// Exams: what is left before each exam, the free time for it, and a plan that follows the exam date.
;(()=>{
if(!Study.replaced.has('F05'))return
const S=Study,K=S.kit,ui=S.ui,P=S.planner,C=S.capture,esc=ui.esc,plural=ui.plural
const host=S.host('F05')
/** @param {string} id @returns {any} */
const $=id=>document.getElementById(id)
const PARTS={paper:{label:'Past paper',flag:'pastPaperDone',minutes:90,step:2},revision:{label:'Final revision',flag:'revisionDone',minutes:45,step:3}}
// Name, days before the exam, and the name older plans used.
/** @type {[string,number,string][]} */
const CLASSIC=[['Review all notes',7,'Review all # notes'],['Practice problems',5,'Practice problems - #'],['Past papers',3,'Past papers - #'],['Final revision',1,'Final revision - #']]
const RATE=['Terrible','Not great','Okay','Good','Nailed it']
const SORTS=[['date','Date'],['attention','Needs attention'],['subject','Subject'],['category','Type']]
/** @type {any} */
const view={text:'',when:'',sticky:null,open:new Set(),arrive:null,noticed:new Set(),month:localDate().slice(0,7),sheet:null,note:null,queue:null,problem:'',day:''}
if(S.read('exam_view_v1',{}).sort==='attention')examSort='attention'

// ---------- Reading an exam ----------

const today=()=>localDate()
const nowMin=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()}
const find=id=>exams.find(x=>String(x.id)===String(id))
const subjectId=x=>S.subjects.get(x.subjectId)?.code===x.subject?x.subjectId:S.subjects.resolve(x.subject).id
const codeOf=x=>S.subjects.get(subjectId(x))?.code||x.subject
const label=x=>examShownName(x).replace(' (Theory)','')||'Exam'
const title=x=>{const s=String(x.subject||'').trim(),n=String(label(x)||'').trim();return s&&(n.toLowerCase()===s.toLowerCase()||n.toLowerCase().startsWith(s.toLowerCase()+' '))?n:[s,n].filter(Boolean).join(' ')}
const daysTo=x=>ui.daysTo(x.date)
const past=x=>x.date<today()||x.date===today()&&!!x.time&&P.mins(x.time)<=nowMin()
const closed=x=>!!(x.rating||x.archived)
const ahead=x=>!!x.date&&!closed(x)&&!past(x)
const length=x=>x.durationMin||(/ete|end/i.test(x.kind||x.name||'')?180:90)
const running=x=>x.date===today()&&!!x.time&&past(x)&&P.mins(x.time)+length(x)>nowMin()
// Still to come, going on now, or without a date yet.
const current=x=>!closed(x)&&(!past(x)||running(x))
const isPlan=(t,x)=>t.examPlanId!=null&&String(t.examPlanId)===String(x.id)
const clip=(text,n)=>text.length>n?text.slice(0,n-1).trimEnd()+'…':text
const partFor=step=>({2:'paper',3:'revision'})[step]||null
const nextId=()=>Math.max(Date.now(),...exams.map(x=>+x.id+1||0))
const partOf=t=>/^past paper/i.test(t.task)&&t.examPlanStep===2?'paper':/^final revision/i.test(t.task)&&t.examPlanStep===3?'revision':t.examPlanPart||null
// A task the student put aside or crossed off no longer stands for its step.
const live=t=>!t.archived&&!t.notDone
// The student's own task that joined the plan. Its name, date and subject stay the student's.
const joined=t=>!!t.examPlanJoined||t.examPlanDue===''
const andList=list=>list.length<2?list.join(''):list.slice(0,-1).join(', ')+' and '+list.at(-1)
const counted=(tasks,blocks,word='task',other='block')=>andList([tasks&&plural(tasks,word),blocks&&plural(blocks,other)].filter(Boolean))
const quoted=list=>andList([...list.slice(0,3).map(t=>'"'+clip(t.task,60)+'"'),...(list.length>3?[plural(list.length-3,'more task')]:[])])
// Saves while the form is still open, so a refused save keeps what was typed. Null after Cancel.
const saveForm=(options,save)=>ui.form({...options,validate:v=>save(v)?.problem?'Not saved. What you typed is still here.':''})
const tell=(...parts)=>showToast(parts.filter(Boolean).join('. '),'success')
// Text that fn returns is added to the notice.
const change=(text,fn,options)=>{
 const o={message:text,...options}
 try{
  const u=S.undo.run(text,()=>{const r=fn();if(r&&typeof r==='string')o.message+='. '+r;saveExams();return r},o)
  // A refused save was taken back, so the list on screen goes back too.
  if(u.problem){loadExams();queue()}
  return u
 }
 catch(error){console.warn('[Study] exam not saved',error);loadExams();showToast('Not saved. Check available storage.','error');return{ok:false,problem:'Not saved'}}
}

// Links, plan tasks and planned blocks of one exam. Kept for a single draw.
let memo=new Map()
function plan(x){
 if(memo.has(x.id))return memo.get(x.id)
 const topics=new Map((x.topics||[]).map(t=>[String(t.id),t])),every=new Map(todos.map(t=>[String(t.id),t])),tasks=todos.filter(t=>isPlan(t,x)&&(t.completed||live(t))),byId=new Map(tasks.map(t=>[String(t.id),t]))
 const topicOf=new Map(),steps=new Map(),all=S.links.all()
 for(const l of all)if(!l.off&&l.type==='task-topic'&&topics.has(String(l.to.id)))topicOf.set(String(l.from.id),topics.get(String(l.to.id)))
 for(const l of all){
  if(l.off||l.to?.kind!=='block')continue
  const f=l.from,id=String(f.id),task=f.kind==='task'?byId.get(id):null,topic=f.kind==='topic'?topics.get(id):null,own=f.kind==='exam'&&id===String(x.id)
  if(!task&&!topic&&!own)continue
  const s=steps.get(l.to.id)||{key:l.to.id,date:l.to.id.split('~')[0],id:l.to.id.split('~').slice(1).join('~')}
  if(task){s.task=task;s.topic??=topicOf.get(id);s.part??=partOf(task)}
  if(topic)s.topic=topic
  if(own)s.part=f.part
  steps.set(l.to.id,s)
 }
 // A block whose task was deleted or put aside stands for nothing any more.
 const left=new Map()
 for(const l of all)if(!l.off&&l.type==='task-block'&&steps.has(l.to?.id)){const t=every.get(String(l.from.id));left.set(l.to.id,left.get(l.to.id)||!!t&&(t.completed||live(t)))}
 const list=[...steps.values()].map(s=>({...s,block:P.block(s.date,s.id)})).filter(s=>s.block).sort((a,b)=>a.key<b.key?-1:1),dead=s=>left.get(s.key)===false
 const value={tasks,topicOf,steps:list.filter(s=>!dead(s)),loose:list.filter(dead)}
 memo.set(x.id,value)
 return value
}
const gone=s=>s.date<today()||s.date===today()&&s.block.end<=nowMin()
const stepDone=(x,s)=>!!(s.task?.completed||s.topic?.done||s.part&&x[PARTS[s.part]?.flag])
// Blocks the plan may take away again.
const spare=s=>!gone(s)&&s.block.source==='auto'&&!s.block.locked
const stepName=(x,s)=>s.task?.task||s.topic?.name||PARTS[s.part]?.label||title(x)

// ---------- Names that follow the exam ----------

// A plan name carries the exam. Older plans used the bare topic or the subject.
const planName=(base,x)=>clip(base,Math.max(40,180-title(x).length))+' for '+title(x)
const forms=({topic,part,step,extra})=>/** @type {((x:any)=>string)[]} */([
 extra&&topic&&(()=>'Practise '+topic.name),topic&&(x=>planName(topic.name,x)),topic&&(()=>topic.name),part&&(x=>planName(PARTS[part].label,x)),
 CLASSIC[step]&&(x=>planName(CLASSIC[step][0],x)),CLASSIC[step]&&(x=>CLASSIC[step][2].replace('#',x.subject)),x=>'Intensive review - '+x.subject].filter(Boolean))
// The name after an edit, or null when the student wrote the present one.
function renamer(x,text,about,made){
 if(made!=null&&made!==text)return null
 const tail=/ \(\d+ of \d+\)$/.exec(text)?.[0]||'',list=forms(about)
 for(const end of tail?['',tail]:['']){
  const bare=text.slice(0,text.length-end.length),f=list.find(f=>f(x)===bare)||made!=null&&(end||!tail)&&list.find(f=>bare.startsWith(f(x).split(' for ')[0]+' for '))
  if(f)return()=>f(x)+end
 }
 return null
}
const DATES='study_schedule_dates_v1'
// Runs an edit, then gives plan tasks and coming blocks the new name and subject where they still had the app's.
function follow(x,edit){
 memo.delete(x.id)
 const{topicOf,steps,loose}=plan(x),home=()=>Object.hasOwn(allocation,codeOf(x))?codeOf(x):'Other',was=home(),wasId=subjectId(x),sign=()=>' · '+title(x)+' '+(x.date?ui.date(x.date):''),wasSign=sign()
 const mine=todos.filter(t=>!joined(t)&&(isPlan(t,x)||t.examPlanTitle&&topicOf.has(String(t.id)))).map(t=>({t,at:t.subject===was,name:renamer(x,t.task,{topic:topicOf.get(String(t.id)),part:partOf(t),step:t.examPlanStep,extra:!isPlan(t,x)},t.examPlanTitle)}))
 const slots=[...steps,...loose].filter(s=>!gone(s)&&s.block.source==='auto'&&!(s.task&&joined(s.task))).map(s=>({s,at:(s.block.subjectId||null)===(wasId||null),name:renamer(x,s.block.title||'',{topic:s.topic,part:s.part,step:s.task?.examPlanStep},s.task?.examPlanTitle===s.block.title?s.block.title:undefined)}))
 edit()
 memo.delete(x.id)
 const now=home(),nowId=subjectId(x)
 let tasks=0,blocks=0,touched=false
 for(const{t,at,name}of mine){
  const next=name?.()||t.task,move=at&&now!==was
  if(next===t.task&&!move)continue
  if(next!==t.task)t.task=t.examPlanTitle=next
  if(move){t.subject=now;if(exact(codeOf(x)))t.subjectId=exact(codeOf(x));else delete t.subjectId}
  tasks++
 }
 if(tasks){saveTodosState();renderTodos()}
 const all=slots.length?S.read(DATES,{}):null
 for(const{s,at,name}of slots){
  const b=all.days?.[s.date]?.blocks?.find(b=>b.id===s.id);if(!b)continue
  const next=name?.()||b.title,move=at&&nowId!==wasId
  if(String(b.reason||'').endsWith(wasSign)&&sign()!==wasSign){b.reason=b.reason.slice(0,-wasSign.length)+sign();touched=true}
  if(next===b.title&&!move)continue
  b.title=next
  if(move){if(nowId)b.subjectId=nowId;else delete b.subjectId;b.activity=S.subjects.get(nowId)?.code||'Other'}
  blocks++;touched=true
 }
 if(touched){S.write(DATES,all);window.renderSchedule?.()}
 return tasks||blocks?counted(tasks,blocks)+' updated to match':''
}
// A renamed subject also changes the code inside the names that plans gave.
const swapCode=(text,map,mark)=>{
 for(let i=String(text??'').indexOf(mark);i>=0;i=text.indexOf(mark,i+1)){
  const at=i+mark.length,words=text.slice(at).split(' ')
  for(let n=1;n<=Math.min(4,words.length);n++){const code=words.slice(0,n).join(' ');if(map(code)!==code)return text.slice(0,at)+map(code)+text.slice(at+code.length)}
 }
 return text
}
const places=S.places,placeTasks=places.todosState_v4,placeDates=places[DATES]
places.todosState_v4=(v,m)=>{const out=placeTasks(v,m);return{...out,todos:(out.todos||[]).map(t=>{
 if(t.examPlanId==null||joined(t)||t.examPlanTitle!==t.task&&!(t.examPlanTitle===undefined&&/^(past paper|final revision) for /i.test(t.task)))return t
 const task=swapCode(t.task,m,' for ');return task===t.task?t:{...t,task,examPlanTitle:task}
})}}
places[DATES]=(v,m)=>{const out=placeDates(v,m);return{...out,days:Object.fromEntries(Object.entries(out.days||{}).map(([d,x])=>[d,x.blocks?{...x,blocks:x.blocks.map(b=>b.source!=='auto'?b:{...b,...(b.title&&{title:swapCode(b.title,m,' for ')}),...(b.reason&&{reason:swapCode(b.reason,m,' · ')})})}:x]))}}

// Work that no plan covers yet.
function unplanned(x){
 const{tasks,topicOf,steps}=plan(x),covered=new Set([...tasks.map(t=>topicOf.get(String(t.id))),...steps.filter(s=>!gone(s)).map(s=>s.topic)].filter(Boolean))
 const rank={low:0,medium:1,high:2}
 const out=(x.topics||[]).filter(t=>!t.done&&!covered.has(t)).map((t,i)=>({key:'topic:'+t.id,kind:'topic',topic:t,step:0,title:planName(t.name,x),minutes:P.topicMinutes(t),order:[rank[t.confidence]??1,i],
  reason:t.confidence?({low:'Low',medium:'Medium',high:'High'})[t.confidence]+' confidence':'No confidence set'})).sort((a,b)=>a.order[0]-b.order[0]||a.order[1]-b.order[1])
 for(const[kind,p]of Object.entries(PARTS))if(!x[p.flag]&&!tasks.some(t=>partOf(t)===kind)&&!steps.some(s=>s.part===kind&&!gone(s)))
  out.push({key:'exam:'+x.id+'#'+kind,kind,step:p.step,title:planName(p.label,x),minutes:p.minutes,order:[3],reason:kind==='paper'?'After the topics':'Last free time before the exam',...(kind==='revision'&&{last:true})})
 return out
}

const classicLeft=x=>{const have=new Set(plan(x).tasks.map(t=>t.examPlanStep));return CLASSIC.map((_,i)=>i).filter(i=>!have.has(i))}
// The way of planning to open: the last one used, unless only the other still has work to plan.
function planMode(x){
 const p=x.planPrefs||{}
 return p.classic&&(classicLeft(x).length||!unplanned(x).length)?'classic':p.datesOnly?'due':'timed'
}
const planLeft=x=>planMode(x)==='classic'?classicLeft(x):unplanned(x)

// Topics first, then the past paper, then final revision.
function place(x,list,holds=[]){
 const from=today(),to=P.addDays(x.date,-1),placed=[],unplaced=[],replace=[...holds]
 if(to<from)return{placed,unplaced:list.map(item=>({item,why:'The exam is today'}))}
 const near=daysTo(x)<=7?3:5
 let after
 for(const kinds of [['topic','step'],['paper'],['revision']]){
  const items=list.filter(i=>kinds.includes(i.kind)).map(i=>({...i,key:'plan:'+i.key,own:i.key,ref:{examId:x.id},subjectId:subjectId(x),tier:near}))
  if(!items.length)continue
  let r=P.propose({items:items.map(i=>after&&kinds[0]!=='topic'?{...i,after}:i),from,to,replace})
  if(r.unplaced.length&&after&&kinds[0]!=='topic'){
   const again=P.propose({items:r.unplaced.map(u=>{const{after:_,...item}=u.item;return item}),from,to,replace})
   r={placed:[...r.placed,...again.placed],unplaced:again.unplaced}
  }
  placed.push(...r.placed);unplaced.push(...r.unplaced);replace.push(...r.placed)
  const end=r.placed.at(-1)
  if(end){const at=end.date+'T'+P.clock(Math.min(end.end,1439));if(!after||at>after)after=at}
 }
 return{placed,unplaced}
}
const isFree=(date,start,end)=>P.gaps(date,{min:5}).some(g=>g.start<=start&&g.end>=end)
const slotText=s=>ui.date(s.date)+', '+P.clock(s.start)+' to '+P.clock(s.end)

// ---------- Repair ----------

const legacyOffset=t=>t.examPlanStep!=null&&!/^intensive/i.test(t.task)?CLASSIC[t.examPlanStep]?.[1]:null
// true when the app set the date, false when the student did, null when it cannot tell.
function appDated(t,date){
 if(t.examPlanDue!==undefined)return t.dueDate===t.examPlanDue
 const n=legacyOffset(t)
 if(n&&t.dueDate===P.addDays(date,-n))return true
 return/^intensive/i.test(t.task)&&t.createdAt&&t.dueDate===localDate(new Date(t.createdAt))?true:null
}
function broken(x){
 if(!ahead(x)||x.planPrefs?.repairs===false||daysTo(x)<1)return null
 const{tasks,steps}=plan(x),made=x.planPrefs?.for,moved=made&&made!==x.date,base=made||x.date,moves=[],why={after:0,missed:0,clash:0}
 const open=tasks.filter(t=>!t.completed),timed=new Set(steps.filter(s=>s.task).map(s=>s.task.id))
 for(const s of steps){
  if(stepDone(x,s)||s.block.locked)continue
  const mine=s.task?appDated(s.task,base):true
  if(mine===false)continue
  let reason=''
  if(s.date>=x.date)reason='after'
  else if(gone(s)||s.block.state==='skipped'){
   const later=steps.some(o=>o!==s&&!gone(o)&&o.block.state!=='skipped'&&(s.task?o.task===s.task:s.topic?o.topic===s.topic:o.part===s.part))
   if(!later&&!P.outcome(s.date,s.id).followed)reason='missed'
  }
  else if(s.block.clashes.some(id=>{const b=P.block(s.date,id);return b&&b.source!=='auto'}))reason='clash'
  if(reason)why[reason]++
  if(reason||moved&&s.part&&x.date>made)moves.push({s,task:s.task,ask:mine===null,reason:reason||'moved'})
 }
 const loose=open.filter(t=>!timed.has(t.id)&&t.dueDate),shift=t=>{const n=legacyOffset(t);return n?ui.daysTo(t.dueDate)+n-daysTo(x):0}
 const drift=!made&&loose.length>1&&loose.every(t=>t.examPlanDue===undefined&&shift(t)&&shift(t)===shift(loose[0]))
 for(const t of loose){
  const mine=appDated(t,base),late=t.dueDate>=x.date
  if(mine===false||!moved&&!late&&!drift)continue
  if(late)why.after++
  moves.push({task:t,ask:mine===null,reason:late?'after':'moved'})
 }
 if(!moves.length)return null
 const text=moved||drift?'The exam moved'+(moved?' from '+ui.date(made)+' to '+ui.date(x.date):''):[why.missed&&plural(why.missed,'planned block')+(why.missed===1?' was':' were')+' missed',why.clash&&plural(why.clash,'block')+(why.clash===1?' clashes':' clash')+' with your schedule',why.after&&plural(why.after,'step')+(why.after===1?' falls':' fall')+' after the exam'].filter(Boolean).join('. ')
 return{moves,text,made:made||null}
}
const repairKey=x=>'exam-plan:'+x.id
function repairRows(x,fix){
 const last=P.addDays(x.date,-1),items=[],rows=fix.moves.map((m,i)=>{
  const row={id:'r'+i,...m,on:!m.ask,title:m.s?stepName(x,m.s):m.task.task,from:m.s?slotText({date:m.s.date,start:m.s.block.start,end:m.s.block.end}):'Due '+ui.date(m.task.dueDate)}
  if(m.s){const part=m.s.part;items.push({key:row.id,kind:PARTS[part]?part:'topic',title:row.title,minutes:m.s.block.end-m.s.block.start,order:[1,i],...(part==='revision'&&{last:true})})}
  else{
   const n=legacyOffset(m.task),by=n&&m.task.examPlanDue===undefined?P.addDays(x.date,-n):P.addDays(m.task.dueDate,fix.made?Math.round((S.parseDay(x.date).getTime()-S.parseDay(fix.made).getTime())/864e5):0)
   row.due=by<today()?today():by>last?last:by
  }
  return row
 })
 const r=place(x,items)
 for(const p of r.placed)rows.find(row=>row.id===p.item.own).slot=p
 for(const u of r.unplaced)Object.assign(rows.find(row=>row.id===u.item.own),{why:u.why,due:last})
 return rows.filter(r=>r.slot||r.why||r.due!==r.task.dueDate)
}
function dropBlock(s){P.removeBlock({date:s.date,id:s.id});for(const l of S.links.for('block',s.key))S.links.remove(l.id)}
const TAKEN='This time is taken now'
function applyRepair(x,rows){
 if(rows.some(r=>r.slot&&!isFree(r.slot.date,r.slot.start,r.slot.end)))return{ok:false,problem:TAKEN}
 const text=plural(rows.length,'plan step')+' moved for '+title(x)
 return change(text,()=>{
  for(const r of rows){
   // A missed block stays on its day as a record.
   if(r.s&&!gone(r.s))dropBlock(r.s)
   if(r.slot)putBlock(x,{key:r.s.topic?'topic:'+r.s.topic.id:r.s.part?'exam:'+x.id+'#'+r.s.part:'task:'+r.task?.id,kind:r.s.part||'topic',title:r.title},r.slot,r.task,'Moved to fit before the exam')
   if(r.task){r.task.dueDate=r.slot?.date||r.due;r.task.examPlanDue=r.task.dueDate}
  }
  saveTodosState();renderTodos()
  x.planPrefs={...x.planPrefs,for:x.date}
 })
}
function putBlock(x,item,slot,task,reason){
 const done=P.accept([{item:{...item,subjectId:subjectId(x)},date:slot.date,start:slot.start,end:slot.end,reason}],{label:item.title})
 const made=done.blocks[0]
 if(made&&task&&!item.key.startsWith('task:'))S.links.add('task-block',{kind:'task',id:task.id},{kind:'block',id:made.date+'~'+made.id},{toast:false})
}

// ---------- Writes ----------

// Returns what else changed with the exam, as text.
function setFields(x,fields){
 if(fields.date!==undefined&&fields.date!==x.date){
  const{tasks,steps}=plan(x)
  if(tasks.length||steps.length){
   // Dates the app set are marked before the exam moves, so they can be told from the student's.
   const made=x.planPrefs?.for||x.date
   let marked=false
   for(const t of tasks)if(t.examPlanDue===undefined&&appDated(t,made)){t.examPlanDue=t.dueDate;marked=true}
   if(marked)saveTodosState()
   x.planPrefs={...x.planPrefs,for:made}
  }
  if(fields.date>=today())delete x.archived
 }
 return follow(x,()=>{
  Object.assign(x,fields)
  for(const k of ['durationMin','room','seat','subjectId'])if(x[k]==null||x[k]==='')delete x[k]
 })
}
function insert(fields){
 const x={id:nextId(),...JSON.parse(JSON.stringify(fields)),v:2}
 exams.push(x)
 return x
}
const exact=code=>{const r=S.subjects.resolve(code);return r.match==='exact'?r.id:undefined}
const addTopics=(x,names,/** @type {(name:string)=>any} */extra=()=>({}))=>{
 const fresh=names.map(n=>n.trim().slice(0,200)).filter(Boolean).map(name=>({id:S.uid('tp-'),name,done:false,...extra(name)}))
 x.topics=[...(x.topics||[]),...fresh]
 return fresh
}
// A topic may be on the list more than once. The notice names it.
function repeats(x,names){
 const key=n=>ui.fold(n).trim(),n=new Map();for(const t of x.topics||[])n.set(key(t.name),(n.get(key(t.name))||0)+1)
 const out=[...new Map(names.map(v=>[key(v),v.trim()]))].filter(([k])=>n.get(k)>1)
 return!out.length?'':out.length===1?out[0][1]+' is on the list '+(n.get(out[0][0])===2?'twice':n.get(out[0][0])+' times'):andList([...out.slice(0,3).map(o=>o[1]),...(out.length>3?[out.length-3+' more']:[])])+' are on the list more than once'
}
const topicLines=text=>text.split(/\r?\n/).map(l=>l.replace(/^\s*(?:[-*•–]|\d{1,3}[.)])\s*/,'').trim()).filter(Boolean)
const topicAt=id=>{for(const x of exams){const t=x.topics?.find(t=>String(t.id)===String(id));if(t)return{x,t}}return null}
// Returns false when a plan task of this part still waits for another task.
function setPart(x,part,on){
 memo.delete(x.id)
 const mine=plan(x).tasks.filter(t=>partOf(t)===part&&!!t.completed!==on),ids=new Set(mine.map(t=>String(t.id)))
 const first=t=>P.waitsFor({dependsOn:[].concat(t.dependsOn??t.dependencies??[]).filter(id=>!ids.has(String(id)))}),held=on&&mine.find(first)
 if(held){
  const w=first(held)
  showToast('"'+clip(held.task,80)+'" waits for "'+clip(w.task,60)+'". Finish that task first.','warning',{label:'Open task',fn:()=>S.open({kind:'task',id:w.id})})
  return false
 }
 change(title(x)+' '+PARTS[part].label.toLowerCase()+(on?' done':' reopened'),()=>{
  x[PARTS[part].flag]=on
  // Parts of a split step may wait for each other, so go on while one of them can change.
  let left=mine,hit=false
  for(let moved=true;moved&&left.length;){moved=false;left=left.filter(t=>{if(!changeTaskCompletion(t,on))return true;hit=moved=true;return false})}
  if(hit){saveTodosState();renderTodos()}
 })
 return true
}
// A finished past paper or revision task counts towards readiness.
function syncParts(){
 let hit=false
 for(const x of exams)if(ahead(x))for(const[part,p]of Object.entries(PARTS)){
  const mine=todos.filter(t=>isPlan(t,x)&&partOf(t)===part&&(t.completed||live(t)))
  if(mine.length&&mine.every(t=>t.completed)!==!!x[p.flag]){x[p.flag]=!x[p.flag];hit=true}
 }
 if(hit)saveExams()
}
function makeTask(x,/** @type {any} */{title:task,minutes,due,step,topic,priority}){
 const before=new Set(todos.map(t=>t.id)),code=codeOf(x)
 createTasks({task,subjects:[Object.hasOwn(allocation,code)?code:'Other'],priority:priority||(due&&ui.daysTo(x.date)-ui.daysTo(due)<=2?'high':'medium'),kind:'study',dueDate:due||null,estimatedMinutes:minutes})
 const t=todos.find(t=>!before.has(t.id))
 if(exact(code))t.subjectId=exact(code)
 if(step!=null)Object.assign(t,{examPlanId:x.id,examPlanStep:step,examPlanDue:due||null})
 if(topic)S.links.add('task-topic',{kind:'task',id:t.id},{kind:'topic',id:topic.id},{toast:false})
 return t
}
function start(x,topic,minutes){
 const fields={subjectId:subjectId(x)||undefined,examId:x.id,topicId:topic?.id,minutes,origin:topic?'topic:'+topic.id:'exam:'+x.id}
 const task=plan(x).tasks.find(t=>!t.completed&&topic&&plan(x).topicOf.get(String(t.id))===topic)
 if(task)fields.taskId=task.id
 return typeof S.session?.start==='function'?S.session.start(fields):window.v8StartSession(codeOf(x),minutes,true)
}

// ---------- Typed lines ----------

/** @type {[string,RegExp][]} */
const WORDS=[['quiz',/\bquiz\b/i],['viva',/\bviva\b/i],['test',/\bclass test\b/i],['mock',/\bmock(?: test)?\b/i],['prelims',/\bprelims?\b/i],['mains',/\bmains?\b/i],['interview',/\binterview\b/i],['final',/\bfinals?\b/i],['test',/\btest\b/i]]
const normal=text=>text.replace(/\t/g,' ').replace(/\b(\d{1,2})-(\d{1,2})-(\d{4}|\d{2})\b/g,'$1/$2/$3').replace(/\b(\d{1,2})-([a-z]{3,9})-(\d{4}|\d{2})\b/gi,(_,d,m,y)=>d+' '+m+' '+(y.length===2?'20'+y:y))
function details(r){
 let rest=' '+(r.title||'')+' ',cat='regular',kind='',kindText='',mode='theory',room
 const take=re=>{const m=re.exec(rest);if(m)rest=rest.replace(m[0],' ');return m}
 if(take(/\bimprovement\b/i))cat='improvement'
 else if(take(/\b(?:reappear|backlog)\b/i))cat='reappear'
 if(take(/\b(?:practical|lab)\b/i))mode='practical'
 take(/\btheory\b/i)
 // "room 34-301" reads as the room, with or without the word.
 const at=take(/(?<=\s)(?:(?:room|rm|hall)\.?\s*)?(\d{1,2}-\d{3}[a-z]?)(?=\s)/i);if(at)room=at[1]
 const type=C.value(r,'type'),x=S.subjects.get(C.value(r,'subject'))
 if(type==='mte')kind='mid'
 else if(type==='ete')kind='end'
 else if(/^ca[123]$/.test(type||''))kind=type
 else if(type){kind='other';kindText=type.toUpperCase().replace(/(\d)/,' $1')}
 for(const w of x?[x.code,x.name,...(x.aliases||[])].filter(Boolean):[]){const i=rest.toLowerCase().indexOf(' '+w.toLowerCase()+' ');if(i>=0)rest=rest.slice(0,i)+' '+rest.slice(i+w.length+2)}
 const rival=!x&&EXAM_COMPETITIVE.find(n=>rest.trim().toLowerCase().startsWith(n.toLowerCase()))
 if(rival){cat='competitive';rest=rest.trim().slice(rival.length)+' ';if(kind==='end')kind='final'}
 if(!kind)for(const[id,re]of WORDS)if(take(re)){kind=id;break}
 if(cat!=='competitive'&&kind==='final')kind='end'
 if(kind&&!examKindsFor(cat).some(k=>k.id===kind)){kindText=({mock:'Mock Test',prelims:'Prelims',mains:'Mains',interview:'Interview'})[kind]||kindText||kind;kind='other'}
 rest=rest.replace(/\s+/g,' ').replace(/^[\s,:;|·-]+|[\s,:;|·-]+$/g,'')
 return{cat,kind,kindText,mode,room,rest,subject:x?.code||rival||'',known:!!x||!!rival}
}
function fieldsFrom(r){
 const d=details(r),t=C.value(r,'time'),span=t?.end?(P.mins(t.end)-P.mins(t.start)+1440)%1440:C.value(r,'length')
 let{subject,kind,kindText,rest}=d
 if(!subject){subject=/^[a-z]{2,5}\s?\d{3}[a-z]?$/i.test(rest)?rest.toUpperCase().replace(/\s/g,''):rest;rest='';const m=/^([A-Z]{2,5}\s?\d{3}[A-Z]?)\s+(.+)$/i.exec(subject);if(m){subject=m[1].toUpperCase().replace(/\s/g,'');if(!kind)rest=''}}
 if(!kind&&rest){kind='other';kindText=rest;rest=''}
 const name=(examComposeName({cat:d.cat,kind,kindText,mode:d.mode})||subject+' Exam')+(rest?' · '+rest:'')
 return{subject,subjectId:exact(subject),name,date:C.value(r,'date'),time:t?.start||null,cat:d.cat,kind:kind||null,mode:examKindsFor(d.cat).find(k=>k.id===kind)?.mode?d.mode:null,durationMin:span||undefined,room:d.room}
}
// The last subject stays for the next line when the line names none.
function readLine(text,options={}){
 const line=normal(text),r=C.read(line,{context:'exam',...options})[0]
 if(!r||r.chips.some(c=>c.type==='subject')||!view.sticky||options.plain)return r
 const code=S.subjects.get(view.sticky)?.code
 if(!code||details(r).rest)return r
 const next=C.read(code+' '+line,{context:'exam',...options})[0],chip=next.chips.find(c=>c.type==='subject')
 if(chip&&chip.state==='sure')chip.state='assumed'
 return next
}
// "CSE205 · Mid Term", or just "CSE205 Exam" when the name already starts with the subject.
const named=(subject,name)=>!subject?name:!name||String(name).toLowerCase().startsWith(String(subject).toLowerCase()+' ')?name||subject:subject+' · '+name
const summary=f=>[named(f.subject,label(f)),f.date&&ui.date(f.date),f.time&&(f.time+(f.durationMin?' to '+P.clock(P.mins(f.time)+f.durationMin):'')),f.room&&'Room '+f.room].filter(Boolean).join(' · ')
const twin=f=>exams.find(x=>!closed(x)&&x.subject===f.subject&&(x.kind||'')===(f.kind||'')&&(x.cat||'regular')===f.cat&&(f.kind||x.name===f.name)&&(x.mode||'')===(f.mode||''))
C.savers.exam=(r,extra={})=>{
 const f={...fieldsFrom(r),...extra}
 if(!f.subject)return{ok:false,problem:'Add a subject'}
 if(!f.date)return{ok:false,problem:'Add a date'}
 let x
 const u=change(title(f)+' added for '+ui.date(f.date),()=>{x=insert(f)})
 return{...u,result:{kind:'exam',ids:x&&u.ok?[x.id]:[]}}
}

// ---------- Composer ----------

const sinceTerm=()=>P.term.current()?.start||P.addDays(today(),-120)
function offers(){
 const from=sinceTerm(),out=[]
 for(const s of S.subjects.list()){
  const have=exams.filter(x=>(subjectId(x)||x.subject)===s.id&&(x.cat||'regular')==='regular'&&x.date>=from),course=(marksState.semesters||[]).flatMap(t=>t.subjects||[]).find(c=>(c.subjectId||S.subjects.resolve(String(c.name).split(':')[0]).id)===s.id)
  const labels=(course?.components||[]).map(c=>String(c.label||'')),kinds=labels.length?[...['ca1','ca2','ca3'].filter(k=>labels.some(l=>l.toLowerCase().replace(/\s/g,'')===k)),...(labels.some(l=>/mid\s*-?term|\bmte\b/i.test(l))?['mid']:[]),...(labels.some(l=>/end\s*-?term|\bete\b/i.test(l))?['end']:[])]:['mid','end']
  kinds.filter(k=>!have.some(x=>x.kind===k)&&!(k!=='end'&&have.some(x=>x.kind==='end'&&past(x)))).forEach((kind,i)=>out.push({subject:s,kind,rank:(s.id===view.sticky?0:10)+i}))
 }
 return out.sort((a,b)=>a.rank-b.rank).slice(0,4)
}
const kindName=k=>EXAM_KINDS.academic.find(x=>x.id===k)?.label||''
const kindWord={mid:'MTE',end:'ETE',ca1:'CA1',ca2:'CA2',ca3:'CA3'}
const composer=()=>'<section class="fx-panel f05-composer" aria-label="Add an exam"><div class="f05-field"><label class="f05-sr" for="f05-line">Add an exam</label><input id="f05-line" class="fx-input" autocomplete="off" spellcheck="false" aria-describedby="f05-say" placeholder="cse205 mte 12 jan 10am" value="'+esc(view.text)+'">'+K.button('Add',{attrs:{'data-add':true}})+'</div><div id="f05-read"></div><div class="f05-tools">'+
 K.button('More details',{kind:'quiet',small:true,attrs:{'data-form':true}})+K.button('Paste a datesheet',{kind:'quiet',small:true,attrs:{'data-sheet':true}})+'</div></section>'
function drawReading(){
 const box=$('f05-read');if(!box)return
 const text=view.text.trim(),r=text?readLine(view.text,{date:view.when||undefined}):null
 $('f05-line')?.[view.problem?'setAttribute':'removeAttribute']('aria-invalid','true')
 box.replaceChildren()
 if(r){
  const chips=document.createElement('div'),say=document.createElement('p'),f=r.problem?null:fieldsFrom(r),same=f&&twin(f)
  say.id='f05-say';say.className='fx-note'+(r.problem||view.problem?' fx-warn':'');say.setAttribute('role','status')
  say.textContent=r.problem||view.problem||'Adds '+summary(f)+(same?'. '+title(same)+' is already set for '+ui.date(same.date):'')
  ui.chips(chips,r,{onChange:t=>{view.text=t;view.problem='';$('f05-line').value=t;drawReading();$('f05-line').focus()}})
  box.append(chips,say)
  return
 }
 const list=offers()
 box.innerHTML=(view.when?'<div class="f05-date"><span class="fx-badge">'+esc(ui.date(view.when))+'</span>'+K.button('Clear date',{kind:'quiet',small:true,attrs:{'data-cleardate':true}})+'</div>':'')+
  (list.length?'<div class="f05-offers" role="group" aria-label="Exams without a date">'+list.map(o=>'<button type="button" class="fx-chip auto f05-offer" data-offer="'+esc(o.subject.id+'|'+o.kind)+'">'+esc(o.subject.code+' · '+kindName(o.kind))+'</button>').join('')+'</div>':'')+'<p id="f05-say" class="fx-note'+(view.problem?' fx-warn':'')+'" role="status">'+(view.problem?esc(view.problem):view.when?list.length?'Choose one to add it on this date, or type a subject.':'Type a subject to add it on this date.':'')+'</p>'
}
const clearLine=()=>{view.text=view.when=view.problem='';const line=$('f05-line');if(line)line.value=''}
function added(ids,focus=true){
 const x=find(ids?.[0]);if(!x)return
 if(examFilter!=='all'&&(x.cat||'regular')!==examFilter)examFilter='all'
 view.sticky=subjectId(x)||view.sticky;clearLine()
 render()
 if(focus)$('f05-line')?.focus({preventScroll:true})
 studyPulse(row(x.id))
}
function addLine(){
 const r=view.text.trim()&&readLine(view.text,{date:view.when||undefined})
 const u=r?C.commit(r):{ok:false,problem:'Type a subject and a date first, such as cse205 mte 12 jan'}
 if(!u.ok){view.problem=u.problem;drawReading();$('f05-line').focus();return}
 added(u.result.ids)
}
function takeOffer(key){
 const[id,kind]=key.split('|'),s=S.subjects.get(id)
 if(view.when){
  let x
  const f={subject:s.code,subjectId:id,name:examComposeName({cat:'regular',kind,mode:'theory'}),date:view.when,time:null,cat:'regular',kind,mode:['mid','end'].includes(kind)?'theory':null}
  if(change(title(f)+' added for '+ui.date(f.date),()=>{x=insert(f)}).ok)added([x.id],false)
  return
 }
 view.text=s.code+' '+kindWord[kind]+' ';view.problem=''
 const line=$('f05-line');line.value=view.text;line.focus();line.setSelectionRange(line.value.length,line.value.length)
 drawReading()
}
function compose(text='',when){
 if(document.body.dataset.activeSub!=='exams'){v8.visit='exams';jump('exams')}
 view.text=text;view.problem='';if(when!==undefined)view.when=when
 const now=$('f05-line');if(now)now.value=text
 render()
 const line=$('f05-line'),to=/** @type {any} */(when&&$('f05-read')?.querySelector('.f05-offer')||line)
 to.focus({preventScroll:true});line.closest('.f05-composer').scrollIntoView({block:'nearest',behavior:studyReduced()?'auto':'smooth'})
}

// ---------- Datesheet ----------

function datesheet(text=''){
 let lines=[]
 const load=value=>{
  lines=value.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).slice(0,60).map((line,i)=>({id:i,line,on:null}))
 }
 const check=l=>{
  const r=readLine(l.line,{plain:true}),f=r&&!r.problem?fieldsFrom(r):null,same=f&&twin(f)
  const known=f&&(f.subjectId||f.cat==='competitive'||/^[A-Z]{2,5}\d{3}/.test(f.subject))
  const note=r?.problem||(same?same.date===f.date?'Already added':'Already set for '+ui.date(same.date):!known?'Is '+f.subject+' a subject?':!f.subjectId&&f.cat!=='competitive'?f.subject+' is not in your subjects':'')
  return{r,f,note,on:!!f&&(l.on??(!same&&!!known))}
 }
 const picked=()=>lines.map(l=>({l,c:check(l)})).filter(x=>x.c.on)
 load(normal(text))
 const sheet=ui.sheet({title:'Paste a datesheet',kind:'panel',content:'<div class="f05-paste"></div>'}),box=sheet.body.querySelector('.f05-paste')
 function draw(){
  const checks=lines.map(l=>({l,c:check(l)})),n=checks.filter(x=>x.c.on).length
  K.draw(box,'<div class="st-field"><label for="f05-paste">One exam on each line</label><textarea id="f05-paste" rows="'+(lines.length?3:7)+'" placeholder="CSE205  Mid Term  12 Jan 2027  10:00">'+esc(lines.map(l=>l.line).join('\n'))+'</textarea></div>'+
   (lines.length?'<ul class="fx-list">'+checks.map(({l,c})=>'<li class="fx-row f05-check" data-id="'+l.id+'"><label class="f05-tick"><input type="checkbox" data-tick="'+l.id+'" aria-label="Add '+esc(c.f?summary(c.f):l.line)+'"'+(c.on?' checked':'')+(c.f?'':' disabled')+'></label><div class="grow"><span class="title">'+esc(c.f?summary(c.f):l.line)+'</span>'+(c.note?'<span class="fx-note'+(c.f?'':' fx-warn')+'">'+esc(c.note)+'</span>':'')+(c.f?'':'<div data-chips="'+l.id+'"></div>')+'</div></li>').join('')+'</ul>':'<p class="fx-note">Each line needs a subject and a date. You can check every row before anything is added.</p>'))
  for(const{l,c}of checks)if(!c.f&&c.r)ui.chips(box.querySelector('[data-chips="'+l.id+'"]'),c.r,{onChange:t=>{l.line=t;draw()}})
  sheet.setActions([{label:'Cancel'},...(lines.length?[{label:n?'Add '+plural(n,'exam'):'Nothing ticked',primary:true,run:save}]:[])])
 }
 function save(){
  const list=picked();if(!list.length)return
  const ids=[]
  const u=change(plural(list.length,'exam')+' added',()=>{for(const{c}of list)ids.push(insert(c.f).id)})
  if(!u.ok)return
  sheet.close();view.sticky=null;added(ids,false);view.sticky=null
 }
 box.addEventListener('input',e=>{const t=/** @type {any} */(e.target);if(t.id==='f05-paste'){load(normal(t.value));draw()}})
 box.addEventListener('change',e=>{const t=/** @type {any} */(e.target);if(t.dataset.tick){lines.find(l=>String(l.id)===t.dataset.tick).on=t.checked;draw()}})
 draw()
 if(!lines.length)$('f05-paste').focus()
 else sheet.el.querySelector('footer .primary')?.focus()
}

// ---------- Full form ----------

let formSheet=null
window.examFormFromExam=x=>{
 const cat=EXAM_CATS.some(c=>c.id===x.cat)?x.cat:'regular',comp=cat==='competitive',has=x.kind&&examKindsFor(cat).some(k=>k.id===x.kind)
 const known=comp?EXAM_COMPETITIVE.includes(x.subject):S.subjects.list().some(s=>s.code===x.subject)
 const f={editId:x.id,cat,subject:known?x.subject:'__other',subjectText:known?'':x.subject||'',kind:has?x.kind:'other',kindText:has&&x.kind!=='other'?'':examShownName(x),mode:x.mode==='practical'?'practical':'theory',date:x.date||'',time:x.time||'',durationMin:x.durationMin||'',room:x.room||'',seat:x.seat||'',nameText:''}
 if(examComposeName(f)!==x.name)f.nameText=x.name||''
 return f
}
/** @param {any} editId @param {any} [prefill] @param {string} [at] the field to start in */
function openForm(editId,prefill,at){
 formSheet?.close()
 const x=editId!=null&&find(editId)
 examForm=x?examFormFromExam(x):{editId:null,cat:'regular',subject:S.subjects.get(view.sticky)?.code||offers()[0]?.subject.code||examCurrentSubjects()[0]||'__other',subjectText:'',kind:'',kindText:'',mode:'theory',date:view.when||'',time:'',durationMin:'',room:'',seat:'',nameText:'',...prefill}
 if(!x&&examForm.cat!=='competitive'&&examForm.subject!=='__other'&&!S.subjects.byCode(examForm.subject))Object.assign(examForm,{subjectText:examForm.subject,subject:'__other'})
 const sheet=formSheet=ui.sheet({title:x?'Edit '+title(x):'Add exam',content:'<form class="f05-form" novalidate></form>',onClose:()=>{if(formSheet===sheet)formSheet=null},
  actions:[{label:'Cancel'},{label:x?'Save changes':'Add exam',primary:true,run:()=>addExam()}]})
 sheet.el.id='addExamModal'
 const form=sheet.body.querySelector('form')
 form.addEventListener('submit',e=>{e.preventDefault();addExam()})
 form.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target instanceof HTMLInputElement){e.preventDefault();addExam()}})
 const put=e=>{const t=/** @type {any} */(e.target);if(!t.dataset.f||t.value==='__new')return;examForm[t.dataset.f]=t.value;formError(t.dataset.f,'');if(t.dataset.f==='subject'&&e.type==='change')renderExamForm();else examPreview()}
 form.addEventListener('input',put);form.addEventListener('change',put)
 K.on(form,'click','[data-formcat]',el=>examSetCat(el.dataset.formcat))
 K.on(form,'click','[data-formkind]',el=>examPick('kind',el.dataset.formkind))
 K.on(form,'click','[data-formmode]',el=>examPick('mode',el.dataset.formmode))
 renderExamForm()
 const first=form.querySelector(at?'[data-f='+at+']':x||prefill?'[data-f=date]':'[data-f]');if(first instanceof HTMLElement){first.focus();if(at&&first instanceof HTMLInputElement)first.select()}
}
window.showAddExamModal=editId=>openForm(editId)
window.renderExamForm=()=>{
 const form=formSheet?.body.querySelector('form'),f=examForm;if(!form||!f)return
 const comp=f.cat==='competitive',kinds=examKindsFor(f.cat)
 const field=(name,text,control,hint='')=>'<div class="st-field"><label for="f05-f-'+name+'">'+text+'</label>'+control.replace(/^<(input|select)/,'<$1 aria-describedby="'+(hint?'f05-h-'+name+' ':'')+'f05-e-'+name+'"')+(hint?'<small id="f05-h-'+name+'">'+hint+'</small>':'')+'<small class="st-error" role="alert" id="f05-e-'+name+'"></small></div>'
 const input=(name,type='text',more='')=>'<input id="f05-f-'+name+'" data-f="'+name+'" type="'+type+'" value="'+esc(f[name])+'" '+more+'>'
 const picks=(name,list,active,text)=>'<div class="st-field" role="group" aria-label="'+text+'"><span class="f05-flabel">'+text+'</span><div class="f05-picks">'+list.map(([id,l])=>'<button type="button" class="fx-chip" data-form'+name+'="'+id+'" aria-pressed="'+(id===active)+'">'+esc(l)+'</button>').join('')+'</div></div>'
 const options=(comp?(f.subject?'':'<option value="" selected>Choose an exam</option>')+EXAM_COMPETITIVE.map(n=>'<option'+(n===f.subject?' selected':'')+'>'+esc(n)+'</option>').join(''):ui.subjectOptions(f.subject==='__other'?'':f.subject,{other:false}))+'<option value="__other"'+(f.subject==='__other'?' selected':'')+'>'+(comp?'Another exam':'Not in my subjects')+'</option>'
 K.draw(form,picks('cat',EXAM_CATS.map(c=>[c.id,c.label]),f.cat,'Category')+
  field('subject',comp?'Exam':'Subject','<select id="f05-f-subject" data-f="subject">'+options+'</select>')+
  (f.subject==='__other'?field('subjectText',comp?'Exam name':'Subject name',input('subjectText','text','maxlength="60"')):'')+
  picks('kind',kinds.map(k=>[k.id,k.label.replace('…','')]),f.kind,'Type')+
  (f.kind==='other'?field('kindText','Type name',input('kindText','text','maxlength="80"')):'')+
  (kinds.find(k=>k.id===f.kind)?.mode?picks('mode',[['theory','Theory'],['practical','Practical']],f.mode,'Paper'):'')+
  '<div class="f05-pair">'+field('date','Exam date',input('date','date'))+field('time','Start time',input('time','time'),'Optional')+'</div>'+
  '<div class="f05-pair three">'+field('durationMin','Length in minutes',input('durationMin','number','min="5" max="600" step="5" placeholder="'+length({kind:f.kind})+' assumed"'))+field('room','Room',input('room','text','maxlength="40"'))+field('seat','Seat',input('seat','text','maxlength="40"'))+'</div>'+
  field('nameText','Custom name',input('nameText','text','maxlength="100" placeholder="Optional"'))+'<p class="fx-note" id="examPreviewName" role="status"></p>')
 examPreview()
}
window.examPreview=()=>{
 const el=$('examPreviewName');if(!el||!examForm)return
 const s=examComposeSubject(examForm),name=examForm.nameText?.trim()||examComposeName(examForm)||(s?s+' Exam':'')
 // The native fields write dates and times the browser's way, so the line repeats them the app's way.
 const day=/^\d{4}-\d{2}-\d{2}$/.test(examForm.date||'')?ui.date(examForm.date):'',at=/^\d{2}:\d{2}$/.test(examForm.time||'')?examForm.time:''
 el.textContent=s?'Shows as '+[named(s,name),day,at].filter(Boolean).join(' · '):''
}
const formError=(name,text)=>{
 const el=$('f05-e-'+name),field=$('f05-f-'+name);if(!el||!field)return
 el.textContent=text
 if(text)field.setAttribute('aria-invalid','true');else field.removeAttribute('aria-invalid')
}
window.addExam=()=>{
 const f=examForm;if(!f)return
 const errors={},subject=examComposeSubject(f),long=f.durationMin===''||f.durationMin==null?undefined:+f.durationMin
 if(!subject||subject==='__other')errors[f.subject==='__other'?'subjectText':'subject']=f.cat==='competitive'?'Choose or type the exam':'Choose or type the subject'
 if(!f.date)errors.date='Choose a date'
 if(long!==undefined&&!(long>=5&&long<=600))errors.durationMin='Use 5 to 600 minutes'
 for(const el of formSheet?.body.querySelectorAll('.st-error')||[])formError(el.id.slice(6),errors[el.id.slice(6)]||'')
 const bad=Object.keys(errors)[0]
 if(bad){$('f05-f-'+bad)?.focus();return}
 const kind=examKindsFor(f.cat).find(k=>k.id===f.kind),old=f.editId!=null&&find(f.editId)
 const fields={subject,subjectId:exact(subject),name:f.nameText?.trim()||examComposeName(f)||subject+' Exam',date:f.date,time:f.time||null,cat:f.cat,kind:f.kind||null,mode:kind?.mode?f.mode:null,durationMin:long,room:f.room?.trim()||undefined,seat:f.seat?.trim()||undefined}
 let x=old
 const u=change(title(fields)+(old?' updated':' added for '+ui.date(fields.date)),()=>{if(old)return setFields(old,fields);x=insert(fields)})
 if(!u.ok&&u.problem)return
 formSheet?.close();examForm=null
 if(old){render();row(x.id)?.focus({preventScroll:true})}
 else added([x.id])
}

// ---------- Plan preview ----------

function planSheet(x){
 if(!ahead(x)||daysTo(x)<1){showToast(ahead(x)?'The exam is today, so there is no day left to plan.':'This exam has passed','info');return}
 const last=P.addDays(x.date,-1),days=daysTo(x)
 let mode=planMode(x),rows=[],message='',stepOpen=false
 const code=codeOf(x),key=t=>String(t.task).trim().toLowerCase()
 const own=()=>plan(x).tasks
 // Tasks the student already has can join, but only when ticked.
 /** @type {Map<string,any>} */
 const fits=new Map(),low=text=>text.trim().toLowerCase()
 CLASSIC.forEach(([name,,old],i)=>{const as={own:'step:'+i,step:i,part:partFor(i)};fits.set(low(planName(name,x)),as);fits.set(low(old.replace('#',x.subject)),as)})
 for(const[part,p]of Object.entries(PARTS))fits.set(low(planName(p.label,x)),{own:'exam:'+x.id+'#'+part,step:p.step,part})
 for(const topic of[...(x.topics||[])].reverse()){const as={own:'topic:'+topic.id,step:0,topic};fits.set(low(planName(topic.name,x)),as);fits.set(low(topic.name),as)}
 const join=todos.filter(t=>!t.completed&&live(t)&&t.examPlanId==null&&fits.has(key(t))&&(t.subject===code||!t.subject||t.subject==='Other')).map(t=>({task:t,on:false,...fits.get(key(t))}))
 const dueFor=(r,i,n)=>{
  if(r.kind==='revision')return last
  const paper=P.addDays(last,-1);if(r.kind==='paper')return paper<today()?today():paper
  const end=Math.max(0,days-3);return P.addDays(today(),n>1?Math.round(i*end/(n-1)):0)
 }
 function fresh(){
  if(mode==='classic'){
   const left=classicLeft(x)
   rows=CLASSIC.map(([t,n],i)=>({key:'step:'+i,kind:'step',step:i,title:planName(t,x),minutes:null,when:'due',due:P.addDays(x.date,-Math.max(1,days>=7?n:Math.round(n*days/7))),reason:'Classic step',on:true})).filter(r=>left.includes(r.step))
  }else rows=unplanned(x).map(r=>({...r,on:true,when:mode==='due'?'due':'auto'}))
  rows=rows.map(r=>({...r,made:r.title,on:!join.some(j=>j.on&&j.own===r.key)}))
  arrange()
 }
 function arrange(){
  if(mode==='classic')return
  const pins=rows.filter(r=>r.on&&r.when==='pin'),auto=rows.filter(r=>r.on&&r.when==='auto'),r=place(x,auto,pins.map(r=>r.slot))
  for(const a of auto){a.slot=null;a.why='';a.split=0}
  for(const p of r.placed)auto.find(a=>a.key===p.item.own).slot={date:p.date,start:p.start,end:p.end}
  for(const u of r.unplaced)Object.assign(auto.find(a=>a.key===u.item.own),{why:u.why,split:u.split||0})
  const loose=rows.filter(r=>r.kind==='topic'&&r.when==='due');rows.forEach(r=>{if(r.when==='due')r.due=r.chosen||dueFor(r,loose.indexOf(r),loose.length)})
 }
 const sheet=ui.sheet({title:'Plan '+title(x),kind:'panel',content:'<div class="f05-plan"></div>'}),box=sheet.body.querySelector('.f05-plan')
 const ready=r=>r.on&&(r.slot||r.when==='due'&&r.due)
 function line(r){
  return'<li class="f05-step'+(r.on?r.why?' miss':' fx-proposed':' off')+'" data-id="'+esc(r.key)+'"><label class="f05-tick"><input type="checkbox" data-tick="'+esc(r.key)+'" aria-label="Include '+esc(r.title)+'"'+(r.on?' checked':'')+'></label><div class="grow"><span class="title">'+esc(r.title)+'</span><span class="fx-meta"><span class="fx-num">'+(r.slot?P.clock(r.slot.start)+' to '+P.clock(r.slot.end):r.why&&r.on?esc(r.why):'Due date only')+'</span>'+(r.minutes?'<span>'+ui.hours(r.minutes*60)+'</span>':'')+'<span>'+esc(r.reason)+'</span></span></div>'+
   (r.on&&r.split?K.button('Split in '+r.split,{small:true,attrs:{'data-split':r.key,'aria-label':'Split '+r.title+' in '+r.split}}):'')+(r.on&&r.why?K.button('Due date only',{small:true,attrs:{'data-dueonly':r.key,'aria-label':'Due date only for '+r.title}}):'')+K.button('Change',{kind:'quiet',small:true,attrs:{'data-change':r.key,'aria-label':'Change '+r.title}})+'</li>'
 }
 function draw(){
  const groups=new Map(),miss=[],off=[]
  for(const r of rows){if(!r.on)off.push(r);else if(r.why)miss.push(r);else{const d=r.slot?.date||r.due;groups.set(d,[...(groups.get(d)||[]),r])}}
  const spareLeft=plan(x).loose.filter(spare).length
  const use=rows.filter(ready),min=use.reduce((n,r)=>n+(r.minutes||0),0),n=use.length+join.filter(j=>j.on).length
  K.draw(box,(message?'<p class="fx-note fx-warn" role="alert">'+esc(message)+'</p>':'')+K.seg('mode',[{id:'timed',label:'Timed blocks'},{id:'due',label:'Due dates only'},{id:'classic',label:'Classic steps'}],mode,'How to plan')+
   '<p class="f05-total">'+(use.length?plural(use.length,'step')+(min?', '+ui.hours(min*60):'')+' on '+plural(groups.size,'day'):rows.length?'No step fits yet':'Everything here is already planned')+'</p><p class="fx-note">Suggested. Nothing is added until you apply it.'+(x.topics?.length||mode==='classic'?'':' Add topics to plan more than revision.')+(use.length?' Steps become '+esc(code)+' study tasks, High priority in the last 2 days and Medium before.':'')+(spareLeft&&n?' '+(spareLeft===1?'1 planned block has no task any more and is':spareLeft+' planned blocks have no task any more and are')+' removed.':'')+'</p>'+
   [...groups].sort((a,b)=>a[0]<b[0]?-1:1).map(([d,list])=>'<h3 class="f05-day">'+esc(ui.date(d))+'<small>'+esc(ui.due(d))+'</small></h3><ul class="f05-steps">'+list.sort((a,b)=>(a.slot?.start??0)-(b.slot?.start??0)).map(line).join('')+'</ul>').join('')+
   (miss.length?'<h3 class="f05-day fx-warn">Does not fit</h3><ul class="f05-steps">'+miss.map(line).join('')+'</ul><p class="fx-note">Shorten a step, leave it with a due date, or <button type="button" class="f05-link st-link" data-open="feature:schedule">change your free time</button>.</p>':'')+
   (off.length?'<h3 class="f05-day">Left out</h3><ul class="f05-steps">'+off.map(line).join('')+'</ul>':'')+
   (join.length?'<h3 class="f05-day">Already in Tasks</h3><p class="fx-note">Tick a task to add it to this plan. It stays your own task, with your name and date, also when the exam is deleted.</p><ul class="f05-steps">'+join.map((j,i)=>'<li class="f05-step"><label class="f05-tick"><input type="checkbox" data-join="'+i+'" aria-label="Add '+esc(j.task.task)+' to the plan"'+(j.on?' checked':'')+'></label><div class="grow"><span class="title">'+esc(j.task.task)+'</span><span class="fx-meta">'+(j.task.dueDate?'Due '+esc(ui.date(j.task.dueDate)):'No due date')+'</span></div></li>').join('')+'</ul>':''))
  // While a step is being changed, its Save is the one primary action on screen.
  sheet.setActions([{label:'Cancel'},...(n?[{label:'Apply '+plural(n,'step'),primary:!stepOpen,run:apply}]:[])])
 }
 const at=k=>rows.find(r=>r.key===k)
 async function edit(r){
  const holds=rows.filter(o=>o!==r&&o.on&&o.slot).map(o=>o.slot),choices=[]
  if(r.minutes)for(let d=today();d<=last&&choices.length<12;d=P.addDays(d,1))for(const g of P.gaps(d,{min:Math.min(25,r.minutes)})){
   let s=g.start
   for(const h of holds.filter(h=>h.date===d).sort((a,b)=>a.start-b.start))if(h.start<s+r.minutes&&h.end>s)s=h.end
   if(s+25<=g.end)choices.push({date:d,start:s,end:g.end})
  }
  const now=r.when==='pin'?r.slot.date+'T'+r.slot.start:r.when
  stepOpen=true;draw()
  const v=await ui.form({title:'Change a step for '+title(x),action:'Save',fields:[{name:'title',label:'Name',value:r.title,required:true,maxlength:200},
   ...(r.minutes?[{name:'minutes',label:'Minutes',type:'number',min:10,max:600,step:5,value:r.minutes,required:true,hint:'Estimate'},
    {name:'when',label:'When',type:'select',value:now,options:[['auto','First free time that fits'],['due','Due date only'],...(r.when==='pin'&&!choices.some(c=>c.date+'T'+c.start===now)?[[now,slotText(r.slot)]]:[]),...choices.map(c=>[c.date+'T'+c.start,ui.date(c.date)+', from '+P.clock(c.start)+' (free until '+P.clock(c.end)+')'])],
     validate:(w,all)=>{const c=choices.find(c=>c.date+'T'+c.start===w);return c&&c.start+ +all.minutes>c.end?'That gap is shorter than '+all.minutes+' minutes':''}}]:[]),
   {name:'due',label:'Due date',type:'date',value:r.chosen||r.due||r.slot?.date||last,min:today(),max:last,hint:'Used when the step has no time',validate:d=>d&&(d<today()||d>last)?'Choose a day from today to '+ui.date(last):''}]})
  stepOpen=false
  if(!v){draw();return}
  r.title=v.title
  if(r.minutes){
   r.minutes=+v.minutes;r.when=['auto','due'].includes(v.when)?v.when:'pin'
   if(r.when==='pin'){const[date,s]=v.when.split('T');r.slot={date,start:+s,end:+s+r.minutes};r.why='';r.split=0}
   else{r.slot=null;r.why=''}
  }
  if(r.when==='due'){r.chosen=v.due||last;r.due=r.chosen}
  arrange();draw()
 }
 function apply(){
  const use=rows.filter(ready),picked=join.filter(j=>j.on)
  if(use.some(r=>r.slot&&!isFree(r.slot.date,r.slot.start,r.slot.end))){
   for(const r of rows)if(r.when==='pin'&&!isFree(r.slot.date,r.slot.start,r.slot.end))r.when='auto'
   message='This time is taken now. The steps below were moved.';arrange();draw();return
  }
  const n=use.length+picked.length
  const u=change(plural(n,'step')+' planned for '+title(x),()=>{
   for(const s of plan(x).loose.filter(spare))dropBlock(s)
   for(const r of use){
    const task=makeTask(x,{title:r.title,minutes:r.minutes,due:r.slot?.date||r.due,step:r.step,topic:r.topic})
    const part=PARTS[r.kind]?r.kind:partFor(r.step)
    if(part)task.examPlanPart=part
    if(r.title===r.made)task.examPlanTitle=r.title
    if(r.slot)putBlock(x,r,r.slot,task,r.reason+' · '+title(x)+' '+ui.date(x.date))
   }
   for(const{task,topic,part,step}of picked){
    Object.assign(task,{examPlanId:x.id,examPlanStep:step,examPlanDue:'',examPlanJoined:true,...(part&&{examPlanPart:part})})
    if(topic)S.links.add('task-topic',{kind:'task',id:task.id},{kind:'topic',id:topic.id},{toast:false})
   }
   saveTodosState();renderTodos()
   x.planPrefs={...x.planPrefs,classic:mode==='classic',datesOnly:mode==='due',for:x.date}
  })
  if(u.ok){sheet.close();render();focusRow(x.id);return}
  // The records were read again, so another try works on those.
  x=find(x.id)||x;for(const j of join)j.task=todos.find(t=>t.id===j.task.id)||j.task
 }
 K.on(box,'click','[data-mode]',el=>{mode=el.dataset.mode;message='';fresh();draw()})
 K.on(box,'change','[data-tick]',el=>{at(el.dataset.tick).on=el.checked;arrange();draw()})
 K.on(box,'change','[data-join]',el=>{const j=join[el.dataset.join];j.on=el.checked;for(const r of rows)if(r.key===j.own)r.on=!j.on;arrange();draw()})
 K.on(box,'click','[data-change]',el=>edit(at(el.dataset.change)))
 K.on(box,'click','[data-dueonly]',el=>{const r=at(el.dataset.dueonly);r.when='due';r.slot=null;r.why='';arrange();draw()})
 K.on(box,'click','[data-split]',el=>{
  const r=at(el.dataset.split),parts=P.split({key:r.key,minutes:r.minutes},r.split)
  rows.splice(rows.indexOf(r),1,...parts.map((p,i)=>({...r,key:p.key,minutes:p.minutes,title:r.title+' ('+(i+1)+' of '+parts.length+')',made:r.made+' ('+(i+1)+' of '+parts.length+')',why:'',split:0})))
  arrange();draw()
 })
 fresh();draw()
 sheet.el.querySelector('footer .primary')?.focus({preventScroll:true})
}

function repairSheet(x){
 let fix=broken(x);if(!fix)return
 let rows=repairRows(x,fix),message=''
 const sheet=ui.sheet({title:'Update the '+title(x)+' plan',kind:'panel',content:'<div class="f05-plan"></div>'}),box=sheet.body.querySelector('.f05-plan')
 function draw(){
  const n=rows.filter(r=>r.on).length,{tasks,steps}=plan(x),moving=new Set(rows.map(r=>r.task).filter(Boolean))
  const stay=[[tasks.filter(t=>t.completed).length,'done'],[steps.filter(s=>s.block.locked&&!gone(s)).length,'locked'],[tasks.filter(t=>!t.completed&&!moving.has(t)&&appDated(t,fix.made||x.date)===false).length,'with your own date']].filter(s=>s[0]).map(s=>s.join(' '))
  K.draw(box,(message?'<p class="fx-note fx-warn" role="alert">'+esc(message)+'</p>':'')+'<p class="f05-total">'+esc(fix.text)+'</p><ul class="f05-steps">'+rows.map(r=>'<li class="f05-step'+(r.on?' fx-proposed':' off')+'" data-id="'+r.id+'"><label class="f05-tick"><input type="checkbox" data-tick="'+r.id+'" aria-label="Move '+esc(r.title)+'"'+(r.on?' checked':'')+'></label><div class="grow"><span class="title">'+esc(r.title)+'</span><span class="f05-was"><span class="f05-sr">Now </span>'+esc(r.from)+'</span><span class="f05-now"><span class="f05-sr">Moves to </span>'+esc(r.slot?slotText(r.slot):'Due '+ui.date(r.due))+'</span>'+(r.why?'<span class="fx-note fx-warn">'+esc(r.why)+', so it keeps only a due date</span>':'')+(r.ask?'<span class="fx-note">Did you set this date? Tick it to let the plan move it.</span>':'')+'</div></li>').join('')+'</ul>'+(rows.length?'':'<p class="fx-note">Every step still fits before the exam.</p>')+(stay.length?'<p class="fx-note">Staying where they are: '+esc(stay.join(', '))+'.</p>':''))
  sheet.setActions([{label:'Keep as it is',run:keep},...(n?[{label:'Move '+plural(n,'step'),primary:true,run:apply}]:[])])
 }
 const done=()=>{sheet.close();render();focusRow(x.id)}
 function keep(){
  const u=change(title(x)+' plan kept as it is',()=>{x.planPrefs={...x.planPrefs,for:x.date};S.links.dismiss(repairKey(x),{until:today()})})
  if(u.problem)x=find(x.id)||x;else done()
 }
 function apply(){
  const u=applyRepair(x,rows.filter(r=>r.on))
  if(u.problem){x=find(x.id)||x;memo.clear();fix=broken(x);if(!fix)return done();rows=repairRows(x,fix);message=u.problem===TAKEN?u.problem+'. New times are below.':'Not saved. Nothing was moved.';draw();return}
  done()
 }
 K.on(box,'change','[data-tick]',el=>{rows.find(r=>r.id===el.dataset.tick).on=el.checked;draw()})
 draw()
 sheet.el.querySelector('footer .primary')?.focus({preventScroll:true})
}

// ---------- Topics ----------

const phone=()=>innerWidth<=560
const confidence={low:'Low',medium:'Medium',high:'High'}
// Open topics of an earlier exam in the same subject.
const source=x=>x.topics?.length||S.links.dismissed('exam-copy:'+x.id)?null:exams.filter(o=>o!==x&&o.date<x.date&&o.subject===x.subject&&(o.topics||[]).some(t=>!t.done)).sort((a,b)=>a.date<b.date?1:-1)[0]||null
function copyTopics(x,from){
 const list=(from.topics||[]).filter(t=>!t.done)
 change(plural(list.length,'topic')+' copied to '+title(x),()=>{for(const t of list)addTopics(x,[t.name],()=>({...(t.confidence&&{confidence:t.confidence}),...(t.estimatedMinutes&&{estimatedMinutes:t.estimatedMinutes})}))})
}
function topicsHtml(x){
 const{topicOf,tasks}=plan(x),from=source(x),linked=new Map()
 for(const l of S.links.all())if(!l.off&&l.type==='task-topic'){const t=todos.find(t=>String(t.id)===String(l.from.id));if(t)linked.set(String(l.to.id),[...(linked.get(String(l.to.id))||[]),t])}
 const list=x.topics||[],note=view.note?.id===String(x.id)?view.note:null
 return'<div class="f05-topics'+(view.arrive===String(x.id)?' arrive':'')+'" data-exam="'+esc(x.id)+'">'+(from?'<div class="f05-copy">'+K.button('Copy '+plural(from.topics.filter(t=>!t.done).length,'open topic')+' from '+clip(label(from),22),{small:true,attrs:{'data-copy':x.id,'aria-label':'Copy open topics from '+title(from)}})+'</div>':'')+
  (list.length?'<ol class="fx-list f05-topiclist" data-list="'+esc(x.id)+'">'+list.map(t=>{
   const mine=linked.get(String(t.id))||[],offer=!t.done&&mine.length&&mine.every(k=>k.completed)
   return'<li class="fx-row f05-topic'+(t.done?' done':'')+'" data-id="'+esc(t.id)+'" data-ref="topic:'+esc(t.id)+'"><button type="button" class="f05-grip" data-handle aria-label="Move '+esc(t.name)+'. Alt and arrow keys also work"></button><label class="f05-tick"><input type="checkbox" data-done="'+esc(t.id)+'" aria-label="'+esc(t.name)+' is done"'+(t.done?' checked':'')+'></label><div class="grow"><button type="button" class="f05-edit title" data-edit="topic:'+esc(t.id)+':name">'+esc(t.name)+'</button><div class="f05-facts">'+S.facts.html('topic',t.id)+(offer?K.button('Mark done',{small:true,attrs:{'data-markdone':t.id}}):'')+'</div></div><button type="button" class="f05-edit f05-conf '+(t.confidence||'')+'" data-conf="'+esc(t.id)+'" aria-label="Confidence for '+esc(t.name)+', '+(confidence[t.confidence]||'not set')+'">'+(confidence[t.confidence]||'Confidence')+'</button><button type="button" class="f05-edit fx-num" data-edit="topic:'+esc(t.id)+':minutes" aria-label="Estimate for '+esc(t.name)+', '+P.topicMinutes(t)+' minutes">'+P.topicMinutes(t)+' min</button><button type="button" class="fx-btn quiet small only f05-more" data-more="topic:'+esc(t.id)+'" aria-label="More for '+esc(t.name)+'">⋯</button></li>'
  }).join('')+'</ol>':'')+
  '<div class="f05-field"><label class="f05-sr" for="f05-topic-'+esc(x.id)+'">Add a topic to '+esc(title(x))+'</label><input class="fx-input" id="f05-topic-'+esc(x.id)+'" data-newtopic="'+esc(x.id)+'" autocomplete="off" aria-describedby="f05-note-'+esc(x.id)+'"'+(note?.bad?' aria-invalid="true"':'')+' placeholder="Add a topic, or paste a list">'+K.button('Add',{attrs:{'data-addtopic':x.id,'aria-label':'Add topic'}})+'</div><small id="f05-note-'+esc(x.id)+'" class="f05-topicnote '+(note?.bad?'st-error':'fx-note fx-warn')+'" role="'+(note?.bad?'alert':'status')+'">'+esc(note?.text||'')+'</small>'+
  '<div class="f05-parts">'+Object.entries(PARTS).map(([k,p])=>'<label><input type="checkbox" data-part="'+k+'"'+(x[p.flag]?' checked':'')+'><span>'+p.label+'</span><small>'+p.minutes+' min</small></label>').join('')+'</div>'+
  '<dl class="f05-place"><div><dt>Room</dt><dd><button type="button" class="f05-edit" data-edit="exam:'+esc(x.id)+':room">'+esc(x.room||'Add room')+'</button></dd></div><div><dt>Seat</dt><dd><button type="button" class="f05-edit" data-edit="exam:'+esc(x.id)+':seat">'+esc(x.seat||'Add seat')+'</button></dd></div><div><dt>Length</dt><dd><button type="button" class="f05-edit" data-edit="exam:'+esc(x.id)+':durationMin">'+length(x)+' min'+(x.durationMin?'':' assumed')+'</button></dd></div></dl>'+
  '<p class="fx-note">Topic minutes are estimates.'+(tasks.some(t=>!t.completed&&!topicOf.get(String(t.id))&&!partOf(t))?' '+plural(tasks.filter(t=>!t.completed&&!topicOf.get(String(t.id))&&!partOf(t)).length,'other plan task')+' in Tasks.':'')+'</p></div>'
}
function toggleTopics(x,on=!view.open.has(String(x.id)),focus=true){
 const id=String(x.id)
 view.note=null
 if(phone()){
  if(!on)return
  const sheet=ui.sheet({title:'Topics for '+title(x)+', '+ui.date(x.date),content:'<div class="f05-topicsheet" data-ref="exam:'+esc(id)+'"></div>',actions:[{label:'Done'}],onClose:()=>{view.sheet=null;render()}})
  view.sheet={id,sheet,box:sheet.body.querySelector('.f05-topicsheet')}
  wire(view.sheet.box);drawSheet()
 }else{
  view.open[on?'add':'delete'](id);view.arrive=on?id:null;render();view.arrive=null
 }
 if(on&&focus)$('f05-topic-'+id)?.focus({preventScroll:phone()})
}
function drawSheet(){
 if(!view.sheet)return
 const x=find(view.sheet.id);if(!x){view.sheet.sheet.close();return}
 if(K.draw(view.sheet.box,topicsHtml(x)))reorder(view.sheet.box)
}
const reorder=root=>{for(const list of root.querySelectorAll('[data-list]'))ui.reorder(list,{onMove:(id,to)=>{
 const x=find(list.dataset.list),t=x.topics.find(t=>String(t.id)===id)
 change(t.name+' moved',()=>{x.topics=x.topics.filter(o=>o!==t);x.topics.splice(to,0,t)},{toast:false});render()
}})}
function saveTopics(x,text){
 const names=topicLines(text).map(n=>n.slice(0,200)),id=String(x.id)
 view.note=null
 if(!names.length)view.note={id,bad:true,text:'Type a topic name'}
 else{
  const u=change((names.length===1?names[0]:plural(names.length,'topic'))+' added to '+title(x),()=>{addTopics(x,names);return repeats(x,names)})
  if(!u.ok)return
  const twice=repeats(x,names);if(twice)view.note={id,text:twice}
  for(const el of document.querySelectorAll('[data-newtopic="'+CSS.escape(id)+'"]'))/** @type {any} */(el).value=''
 }
 render()
}
// Tasks and blocks of a removed topic stay, and lose their link to it.
function removeTopic(x,t){
 memo.delete(x.id)
 const{topicOf,steps}=plan(x),tasks=todos.filter(k=>!k.completed&&live(k)&&topicOf.get(String(k.id))===t).length,blocks=steps.filter(s=>s.topic===t&&!gone(s)).length
 change(t.name+' removed from '+title(x),()=>{dropLinks(new Set(['topic:'+t.id]));x.topics=x.topics.filter(o=>o!==t);return tasks||blocks?'Its '+counted(tasks,blocks)+(tasks+blocks===1?' stays':' stay'):''})
}
const setTopic=(id,fields,text)=>{const hit=topicAt(id);if(hit)change(text,()=>{for(const[k,v]of Object.entries(fields))if(v==null)delete hit.t[k];else hit.t[k]=v})}
const topicTask=(x,t)=>saveForm({title:'Add task for '+t.name+' in '+title(x),action:'Add task',fields:[{name:'title',label:'Task',value:'Practise '+t.name,required:true,maxlength:200},{name:'minutes',label:'Minutes',type:'number',min:5,max:600,step:5,value:P.topicMinutes(t)},{name:'due',label:'Due date',type:'date',value:''}]},
 v=>S.undo.run(v.title+' added',()=>{const k=makeTask(x,{title:v.title,minutes:+v.minutes||null,due:v.due||null,topic:t,priority:'medium'});if(v.title==='Practise '+t.name)k.examPlanTitle=v.title;saveTodosState();renderTodos()},{message:v.title+' added to Tasks'}))
const topicCard=(x,t)=>saveForm({title:'Add card for '+t.name+' in '+title(x),action:'Add card',fields:[{name:'front',label:'Question',type:'textarea',rows:3,value:t.name,required:true},{name:'back',label:'Answer',type:'textarea',rows:3,required:true}]},v=>{
 const deck=codeOf(x),had=new Set(Object.keys(v7.srs[deck]||{}))
 return S.undo.run('Card for '+t.name+' added to '+deck,()=>{window.createSRSCard(deck,v.front,v.back);for(const id of Object.keys(v7.srs[deck]||{}))if(!had.has(id))S.links.add('card-topic',{kind:'card',id},{kind:'topic',id:t.id},{toast:false})})
})
const weakTopics=x=>saveForm({title:'Weak topics in '+title(x),body:'Ticked topics are set to Low confidence. Coming '+x.subject+' exams get them too.',action:'Save',fields:(x.topics||[]).map((t,i)=>({name:'t'+i,label:t.name,type:'checkbox',value:t.confidence==='low'}))},v=>{
 const list=find(x.id)?.topics||[],weak=list.filter((_,i)=>v['t'+i]),later=exams.filter(o=>o.id!==x.id&&ahead(o)&&o.subject===x.subject)
 return change(plural(weak.length,'weak topic')+' saved for '+x.subject,()=>{
  list.forEach((t,i)=>{if(v['t'+i])t.confidence='low';else if(t.confidence==='low')delete t.confidence})
  for(const o of later)for(const t of weak){
   const same=(o.topics||[]).find(p=>p.name.toLowerCase()===t.name.toLowerCase())
   if(same)Object.assign(same,{confidence:'low',done:false});else addTopics(o,[t.name],()=>({confidence:'low'}))
  }
 })
})

// ---------- Rating, result and delete ----------

window.rateExam=(id,rating)=>{
 const x=find(id);if(!x||(x.rating||null)===(rating||null))return
 change(title(x)+(rating?' rated '+RATE[rating-1].toLowerCase():' rating cleared'),()=>{
  if(x.rating)x.ratingHistory=[...(x.ratingHistory||[]),{id:S.uid('rt-'),rating:x.rating,at:x.ratedAt||null}]
  if(rating){x.rating=rating;x.ratedAt=new Date().toISOString()}else{delete x.rating;delete x.ratedAt;delete x.archived}
 })
}
const need=x=>{try{return S.marks?.needFor?.(x.id)||null}catch(error){console.warn('[Study] marks need failed',error);return null}}
const courseFor=x=>{
 const id=need(x)?.courseId,all=(marksState.semesters||[]).flatMap(t=>t.subjects||[])
 return id!=null?all.find(c=>String(c.id)===String(id)):all.filter(c=>(c.subjectId||S.subjects.resolve(String(c.name).split(':')[0]).id)===subjectId(x)&&subjectId(x)).at(-1)
}
function failed(x){
 if(x.kind!=='end'||!past(x)||exams.some(o=>o!==x&&o.subject===x.subject&&o.cat==='reappear'&&o.date>x.date))return false
 const c=courseFor(x);if(!c)return false
 // Marks answers for an actual grade as well. The pass rule stands in while it gives no answer.
 try{
  const now=S.marks?.standing?.(c.id)
  if(typeof now?.fail==='boolean')return now.fail&&(now.kind===undefined||now.kind==='reappear')
  if(c.grade)return['E','F','G'].includes(String(c.grade).trim().toUpperCase())
  const v=window.marksPassFailVerdict(c);return!!v&&v.complete&&v.pass===false
 }catch{return false}
}
const PLAN_FIELDS=['examPlanId','examPlanStep','examPlanDue','examPlanPart','examPlanTitle','examPlanJoined']
const unlinkTask=t=>{for(const k of PLAN_FIELDS)delete t[k]}
// Links of records that are gone go with them, so nothing points at a missing exam or topic.
function dropLinks(ends){
 const hit=e=>!!e&&ends.has(e.kind+':'+e.id),all=S.links.all(),rest=all.filter(l=>!(hit(l.from)||hit(l.to)))
 if(rest.length<all.length)S.write('study_links_v1',rest)
}
window.deleteExam=async id=>{
 const x=find(id);if(!x)return
 memo.delete(x.id)
 const{tasks,steps,loose,topicOf}=plan(x),name=title(x),done=tasks.filter(t=>t.completed),open=tasks.filter(t=>!t.completed&&!joined(t))
 const own=tasks.filter(t=>!t.completed&&joined(t)),side=todos.filter(t=>!t.completed&&live(t)&&!isPlan(t,x)&&topicOf.has(String(t.id)))
 const blocks=[...steps,...loose].filter(s=>spare(s)&&!(s.task&&joined(s.task))),n=open.length,m=blocks.length,total=(x.topics||[]).length
 const what=n?'tasks':'blocks',one=n+m===1
 const fates=n||m?[['Keep '+what,(n?'The '+(n===1?'task stays':n+' tasks stay')+' in Tasks':'')+(n&&m?' and the ':m?'The ':'')+(m?(m===1?'block stays':m+' blocks stay')+' in Schedule':'')+'. '+(one?'It loses':'They lose')+' the link to this exam.'],
  ['Remove '+(n?'open ':'')+what,'Deletes '+(n?'the '+counted(n,0):'')+(n&&m?' and the ':m?'the ':'')+(m?plural(m,'planned block'):'')+'.']]:[]
 const stays=[own.length&&quoted(own)+(own.length===1?', your own task':', your own tasks'),side.length&&quoted(side)+(side.length===1?', added':', added')+' from a topic'].filter(Boolean)
 const how=await new Promise(resolve=>ui.sheet({title:'Delete '+name+'?',kind:'ask',onClose:resolve,content:'<p>'+esc([x.date?ui.date(x.date):'No date',total&&'Its '+plural(total,'topic')+(total===1?' goes too':' go too'),!(n||m||stays.length||done.length)&&'No plan tasks are linked to it'].filter(Boolean).join('. '))+'.</p>'+(n||m?'<p>Its plan has '+esc(counted(n,m,'open task','planned block'))+'.</p><dl class="f05-fate">'+fates.map(([a,b])=>'<div><dt>'+esc(a)+'</dt><dd>'+esc(b)+'</dd></div>').join('')+'</dl>':'')+
   (stays.length?'<p>'+(n||m?'Either way, these stay':'These stay')+' in Tasks without the link: '+esc(stays.join('; '))+'.</p>':'')+(done.length?'<p class="fx-note">'+(done.length===1?'1 done plan task stays':done.length+' done plan tasks stay')+' in Tasks.</p>':''),
  actions:[{label:'Cancel'},...(n||m?[{label:fates[0][0],value:'keep'},{label:fates[1][0],value:'remove',danger:true}]:[{label:'Delete exam',value:'keep',danger:true}])]}))
 if(!how)return
 const near=neighbours(id),cut=how==='remove',kept=[...own,...side]
 if(cut&&open.some(t=>t.id===activeTimerId))stopTimer()
 const u=change(name+' deleted'+(total?' with '+plural(total,'topic'):''),()=>{
  const ends=new Set(['exam:'+x.id,...(x.topics||[]).map(t=>'topic:'+t.id)])
  if(cut){
   for(const s of blocks)dropBlock(s)
   for(const t of open)ends.add('task:'+t.id)
   todos=todos.filter(t=>!open.includes(t))
  }
  const loosened=todos.filter(t=>isPlan(t,x)&&!t.completed);loosened.forEach(unlinkTask)
  dropLinks(ends)
  if(loosened.length||cut&&open.length){saveTodosState();renderTodos()}
  exams=exams.filter(e=>e!==x)
  return[(n||m)&&counted(n,m)+(cut?' removed':n+m===1?' stays':' stay'),kept.length&&quoted(kept)+(kept.length===1?' stays':' stay')+' in Tasks'].filter(Boolean).join('. ')
 })
 if(u.problem){render();land(rowAt(id));return}
 view.open.delete(String(id))
 render();land(...near.map(rowAt),'[data-allcats]','#f05-line')
}
// A menu that shows which record it acts on.
const menuFor=(anchor,name,items,label)=>{
 const m=ui.menu(anchor,items,label+' for '+name)
 // The heading changes the height, so the menu takes its place again.
 if(m?.el){m.el.insertAdjacentHTML('afterbegin','<p class="f05-menuhead" role="presentation">'+esc(name)+'</p>');window.dispatchEvent(new Event('scroll'))}
 return m
}
// A rating moves the exam to another list, so focus goes to the next one that asks.
function rate(x,n){
 const was=closed(x),near=neighbours(x.id,'.f05-asked')
 rateExam(x.id,n)
 if(was===closed(x))return
 render()
 if(closed(x))land(...near.map(rowAt),'.f05-pastbox>summary','#f05-line')
 else{if(past(x)&&!running(x)){view.queue=true;render()}land(rowAt(x.id),'#f05-line')}
}
const rateMenu=(x,anchor)=>menuFor(anchor,title(x),[...RATE.map((l,i)=>({label:(x.rating===i+1?'✓ ':'')+l,run:()=>rate(x,i+1)})),x.rating&&{label:'Clear rating',run:()=>rate(x,null)}],'Rating')
const kindMenu=(x,anchor)=>menuFor(anchor,title(x),[...examKindsFor(x.cat).filter(k=>k.id!=='other').flatMap(k=>k.mode?[[k.id,'theory'],[k.id,'practical']]:[[k.id,null]]).map(([kind,mode])=>{
 const name=examComposeName({cat:x.cat||'regular',kind,mode})
 return{label:(x.kind===kind&&(x.mode||null)===mode?'✓ ':'')+examShownName({cat:x.cat,name}),run:()=>change(title(x)+' is now '+title({...x,name}),()=>setFields(x,{kind,mode,name}))}
}),{label:'Another name',run:()=>openForm(x.id,null,'nameText')}],'Exam type')
function whyPopover(x,anchor){
 const r=P.readiness(x),open=(x.topics||[]).filter(t=>!t.done),sum=open.reduce((n,t)=>n+P.topicMinutes(t),0),before=P.exams().filter(o=>o!==x&&(o.date<x.date))
 const other=before.reduce((n,o)=>n+(P.readiness(o).work||0),0),h=n=>ui.hours(n*60)
 ui.popover(anchor,el=>{
  el.innerHTML='<div class="f05-why"><strong>How this adds up</strong><dl>'+[[plural(open.length,'open topic'),h(sum)],['Past paper',x.pastPaperDone?'Done':'1h 30m'],['Final revision',x.revisionDone?'Done':'45m'],['Work left',h(r.work||0)],...(r.label==='Timetable not set'||r.label==='No topics'?[]:[['Free before '+ui.date(x.date),h(r.free)]])].map(([a,b])=>'<div><dt>'+esc(a)+'</dt><dd class="fx-num">'+esc(b)+'</dd></div>').join('')+'</dl><p class="fx-note">Topic times are estimates. Free time leaves out classes and blocks, and stops at your daily goal. On track means 1.5 times the work.'+(other?' Earlier exams need '+esc(h(other))+' of the same time.':'')+'</p>'+K.button('Close',{small:true})+'</div>'
  el.querySelector('button').onclick=()=>ui.closePopover()
 },{label:'How readiness adds up for '+title(x)})
}

// ---------- Rows ----------

const rowAt=id=>':is(.f05-exam,.f05-past)[data-ref="exam:'+CSS.escape(String(id))+'"]'
/** @returns {HTMLElement|null} */
const row=id=>host.querySelector(rowAt(id))
// Focus stays with an exam when the control that was used goes away.
const stay=(id,...inside)=>{render();if(!view.sheet&&!row(id)?.contains(document.activeElement))land(...inside.map(sel=>rowAt(id)+' '+sel),rowAt(id))}
// The rows after and before one, nearest first.
const neighbours=(id,sel='.f05-exam,.f05-past')=>{
 const all=/** @type {HTMLElement[]} */([...host.querySelectorAll(sel)]).filter(e=>e.getClientRects().length).map(e=>e.dataset.id),i=all.indexOf(String(id))
 return i<0?[]:[all[i+1],all[i-1]].filter(Boolean)
}
// Focuses the first of these that is on screen.
const land=(...selectors)=>{for(const sel of selectors){const el=host.querySelector(sel);if(el instanceof HTMLElement&&el.getClientRects().length){el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'});return}}}
const focusRow=id=>{const el=row(id);if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'});studyPulse(el)}}
function countdown(x){
 const n=daysTo(x)
 if(running(x))return['Now','']
 if(n>0)return[n,n===1?'day':'days']
 if(past(x))return!n?['Today','']:[-n,n===-1?'day ago':'days ago']
 if(!x.time)return['Today','']
 const m=P.mins(x.time)-nowMin()
 return m>=60?[Math.floor(m/60)+'h',m%60+'m left']:[m+'m','left']
}
function nextStep(x){
 const r=P.readiness(x),left=planLeft(x),far=daysTo(x)>0,from=source(x)
 if(r.label==='No topics')return from?{text:'Copy '+plural(from.topics.filter(t=>!t.done).length,'topic')+' from '+clip(label(from),22),attrs:{'data-copy':x.id,'aria-label':'Copy '+plural(from.topics.filter(t=>!t.done).length,'topic')+' from '+title(from)},plan:far&&left.length}:{text:'Add topics',attrs:{'data-topics':x.id},plan:far&&left.length}
 if(r.label==='Timetable not set')return{text:'Add timetable',attrs:{'data-open':'feature:schedule'},plan:far&&left.length}
 if(far&&left.length)return{text:plan(x).tasks.length||plan(x).steps.length?'Plan '+left.length+' more':'Plan',attrs:{'data-plan':x.id}}
 const rank={low:0,medium:1,high:2},t=(x.topics||[]).filter(t=>!t.done).sort((a,b)=>(rank[a.confidence]??1)-(rank[b.confidence]??1))[0]
 if(t)return{text:'Start '+clip(t.name,22),attrs:{'data-start':t.id,'aria-label':'Start '+t.name+', '+P.topicMinutes(t)+' minutes'}}
 const part=Object.entries(PARTS).find(([,p])=>!x[p.flag])
 return part?{text:'Start '+part[1].label.toLowerCase(),attrs:{'data-startpart':part[0]}}:null
}
function needHtml(x){
 if(!S.marks?.needFor)return''
 const n=need(x)
 if(n?.text)return'<button type="button" class="f05-need"'+(n.courseId!=null?' data-open="mark:'+esc(n.courseId)+'"':'')+'>'+esc(n.text)+'</button>'
 if(misplaced(x))return linkChoices(x).length?'<button type="button" class="f05-need link st-link" data-link="'+esc(x.id)+'">Linked to the first sitting. Choose the attempt</button>':''
 const at=linked(x)
 if(at){
  const{part,course,name}=at,done=part&&part.scored!=null&&part.scored!==''
  return'<button type="button" class="f05-need" data-open="mark:'+esc(course.id)+'">'+esc(done?(name?name+' ':'')+part.scored+'/'+part.total+' entered in Marks':name?'Linked to '+name:!part?'Linked to Marks':[part.weight&&'Counts for '+part.weight+' of 100',['mid','ca1','ca2','ca3','test','quiz'].includes(x.kind)&&'No separate pass rule'].filter(Boolean).join('. ')||'Linked to Marks')+'</button>'
 }
 return x.cat==='competitive'||!linkChoices(x).length?'':'<button type="button" class="f05-need link st-link" data-link="'+esc(x.id)+'">Link to Marks</button>'
}
// A retake exam that points at the first sitting, from before attempts could be chosen, counts as not linked.
const isRetake=x=>['reappear','improvement'].includes(x.cat)
const misplaced=x=>isRetake(x)&&!S.marks?.linkFor?.(x.id)&&markLinks(x).some(l=>l.other.kind==='component')
const linked=x=>{
 const l=S.marks?.linkFor?.(x.id)||markLinks(x).find(l=>!isRetake(x)||l.other.kind==='attempt')?.other,all=(marksState.semesters||[]).flatMap(t=>t.subjects||[])
 if(!l)return null
 for(const c of all){
  const part=l.kind==='component'&&(c.components||[]).find(p=>String(p.id)===String(l.id)),a=l.kind==='attempt'&&(c.attempts||[]).find(a=>String(a.id)===String(l.id))
  if(part||a)return{course:c,part:part||a.papers?.[l.role],name:l.name}
 }
 return null
}
// A retake can stand for an attempt only. Marks lists those, and adds a new one when it is chosen.
const linkChoices=x=>[...(isRetake(x)?[]:(marksState.semesters||[]).flatMap(t=>(t.subjects||[]).filter(c=>(c.subjectId||S.subjects.resolve(String(c.name).split(':')[0]).id)===subjectId(x)&&subjectId(x)).flatMap(c=>(c.components||[]).map(p=>({course:c,part:p,label:p.label||'Component',detail:[c.name,t.name].filter(Boolean).join(' · ')}))))),...(S.marks?.triesFor?.(x.id)||[])]
const markLinks=x=>S.links.for('exam',x.id).filter(l=>['component','attempt'].includes(l.other.kind))
const linkTo=(x,o)=>o.link?o.link():S.undo.run(title(x)+' linked to '+(o.part.label||'Marks'),()=>{for(const l of markLinks(x))S.links.remove(l.id);S.links.add('exam-component',{kind:'exam',id:x.id},{kind:'component',id:o.part.id},{toast:false})})
function linkMenu(x,anchor){
 menuFor(anchor,title(x),linkChoices(x).map(o=>({label:o.label,detail:o.detail,run:()=>{if(linkTo(x,o).ok)stay(x.id,'.f05-need')}})),'Marks component')
}
// Marks finds the part of a standard paper by itself. Any other exam needs a link first.
const PAPER={mid:/mid|\bmte\b/i,end:/end|\bete\b/i,ca1:/\bca/i,ca2:/\bca/i,ca3:/\bca/i}
async function enterMarks(x){
 const list=isRetake(x)?[]:linkChoices(x)
 if(linked(x)||need(x)||!list.length||list.some(o=>PAPER[x.kind]?.test(o.part?.label||'')))return S.marks.openEntry(x.id)
 const v=await ui.form({title:title(x)+' is not linked to Marks',body:'Choose the part of the course that this result counts for.',action:'Link to Marks',extra:{label:'Open Marks only',run:()=>S.open({feature:'marks'})},
  fields:[{name:'part',label:'Marks part',type:'select',options:list.map((o,i)=>[i,o.label+' · '+o.detail])}]})
 if(v&&linkTo(x,list[+v.part]).ok)S.marks.openEntry(x.id)
}
function examRow(x,lead){
 const id=esc(x.id),done=past(x),n=done?null:nextStep(x),r=done?null:P.readiness(x),[big,small]=countdown(x),c=examCat(x),topics=x.topics||[],open=view.open.has(String(x.id))&&!phone()
 const fix=done?null:broken(x),notice=fix&&!S.links.dismissed(repairKey(x)),first=lead===x
 const text=need(x)?.text,facts=S.facts.for('exam',x.id).filter(f=>!f.home&&f.text!==text).slice(0,4).map(f=>'<button type="button" class="st-fact '+esc(f.tone||'')+'"'+(f.open?' data-open="'+esc(f.open)+'"':'')+(f.why?' title="'+esc(f.why)+'"':'')+'>'+esc(f.text)+'</button>').join('')
 // A notice rises in only on the draw that first shows it.
 const fresh=notice&&!view.noticed.has(String(x.id));view.noticed[notice?'add':'delete'](String(x.id))
 const rate=done||!x.time&&x.date===today()
 return'<article class="f05-exam'+(done?' done':'')+(!done&&daysTo(x)<=3?' near':'')+'" tabindex="0" data-id="'+id+'" data-ref="exam:'+id+'" aria-label="'+esc(title(x)+', '+ui.date(x.date))+'">'+
  '<div class="f05-count"><strong>'+esc(big)+'</strong><small>'+esc(small)+'</small></div>'+
  '<div class="f05-what"><div class="f05-name"><i style="background:'+esc(S.subjects.color(x.subject))+'" aria-hidden="true"></i><button type="button" class="f05-edit strong" data-edit="exam:'+id+':subject">'+esc(x.subject||'Add subject')+'</button><button type="button" class="f05-edit" data-kind="'+id+'" aria-label="Type, '+esc(label(x))+'">'+esc(label(x))+'</button>'+(c.id==='regular'?'':K.badge(c.label))+'</div>'+
  '<div class="f05-when"><button type="button" class="f05-edit" data-edit="exam:'+id+':date" aria-label="Date, '+esc(ui.date(x.date))+'">'+esc(ui.date(x.date))+'</button><button type="button" class="f05-edit" data-edit="exam:'+id+':time" aria-label="Time, '+esc(x.time||'not set')+'">'+esc(x.time||'Add time')+'</button>'+(x.room?'<button type="button" class="f05-edit" data-edit="exam:'+id+':room">Room '+esc(x.room)+'</button>':'')+(x.seat?'<button type="button" class="f05-edit" data-edit="exam:'+id+':seat">Seat '+esc(x.seat)+'</button>':'')+'</div></div>'+
  (r?'<div class="f05-ready"><button type="button" class="f05-verdict '+(r.tone||'')+'" data-why="'+id+'" aria-label="'+esc(r.label+'. '+r.text)+'. Show the sum"><b>'+esc(r.label)+'</b><span>'+esc(r.text)+'</span></button>'+(r.work&&r.free?K.meter({planned:r.work,target:r.free,max:Math.max(r.free,r.work),label:ui.hours(r.work*60)+' of work, '+ui.hours(r.free*60)+' free',color:r.tone==='warn'?'var(--warm)':''}):'')+'</div>':
   '<div class="f05-ready">'+(running(x)?'<span class="f05-verdict"><b>In progress</b></span>':'')+'</div>')+
  cornerHtml(x)+
  '<div class="f05-foot"><div class="f05-facts">'+needHtml(x)+facts+'</div><div class="f05-acts">'+
   (rate?rateHtml(x):'')+(done?resultButtons(x):'')+
   (n?.plan?K.button('Plan',{small:true,attrs:{'data-plan':x.id}}):'')+(n?K.button(n.text,{small:true,kind:first&&!notice?'primary':'',attrs:n.attrs}):'')+
   (topics.length||open?K.button(open?'Hide topics':'Topics '+topics.filter(t=>t.done).length+' of '+topics.length,{small:true,kind:'quiet',attrs:{'data-topics':x.id,'aria-expanded':String(open)}}):'')+'</div></div>'+
  (notice?'<div class="f05-notice'+(fresh?' arrive':'')+'" role="status"><span><b>Plan needs a change</b> '+esc(fix.text)+'</span><div class="fx-actions">'+K.button('Not now',{kind:'quiet',small:true,attrs:{'data-notnow':x.id}})+K.button('Review change',{kind:first?'primary':'',small:true,attrs:{'data-repair':x.id}})+'</div></div>':'')+
  (open?topicsHtml(x):'')+'</article>'
}
const resultButtons=x=>(typeof S.marks?.openEntry==='function'&&(linked(x)||need(x)||linkChoices(x).length)?K.button('Enter marks',{small:true,attrs:{'data-marks':x.id}}):'')+(x.topics?.length?K.button('Weak topics',{small:true,kind:'quiet',attrs:{'data-weaktopics':x.id}}):'')+(failed(x)?K.button('Add reappear exam',{small:true,attrs:{'data-reappear':x.id}}):'')
const cornerHtml=x=>'<div class="f05-corner"><button type="button" class="fx-btn quiet small only f05-more" data-more="exam:'+esc(x.id)+'" aria-label="More for '+esc(title(x))+'">⋯</button><button type="button" class="fx-btn quiet small only f05-del" data-delete="'+esc(x.id)+'" aria-label="Delete '+esc(title(x))+'">'+K.icon('x')+'</button></div>'
const rateHtml=x=>'<div class="f05-rate" role="group" aria-label="Rate '+esc(title(x))+'">'+RATE.map((l,i)=>'<button type="button" class="fx-chip" data-rate="'+(i+1)+'">'+l+'</button>').join('')+'</div>'
// One line for an exam that is over. An unrated one asks how it went.
function pastRow(x){
 const ask=!!x.date&&!closed(x),topics=x.topics||[],open=view.open.has(String(x.id))&&!phone()
 return'<li class="fx-row f05-past'+(ask?' f05-asked':'')+'" tabindex="-1" data-id="'+esc(x.id)+'" data-ref="exam:'+esc(x.id)+'" aria-label="'+esc(title(x))+'"><div class="grow"><span class="title">'+esc(title(x))+'</span><span class="fx-meta"><span>'+esc(x.date?ui.date(x.date,ask?undefined:{weekday:'short',day:'numeric',month:'short',year:'numeric'}):'No date')+'</span>'+(ask?'<span>'+esc(ui.due(x.date))+'</span>':'')+(examCat(x).id==='regular'?'':'<span>'+esc(examCat(x).label)+'</span>')+'</span>'+(ask&&(linked(x)||need(x)||misplaced(x))?needHtml(x):'')+'</div>'+
  (ask?rateHtml(x):'')+'<div class="f05-acts">'+(open?K.button('Hide topics',{small:true,kind:'quiet',attrs:{'data-topics':x.id,'aria-expanded':'true'}}):ask&&topics.length?K.button('Topics '+topics.filter(t=>t.done).length+' of '+topics.length,{small:true,kind:'quiet',attrs:{'data-topics':x.id,'aria-expanded':'false'}}):'')+resultButtons(x)+
  (ask?'':K.button(x.rating?RATE[x.rating-1]:'Not rated',{small:true,attrs:{'data-ratemenu':x.id,'aria-label':'Rating for '+title(x)+', '+(x.rating?RATE[x.rating-1]:'not rated')}}))+'</div>'+cornerHtml(x)+(open?topicsHtml(x):'')+'</li>'
}

// ---------- Page ----------

const stamp=x=>x.date+'T'+(x.time||'23:59')
const byDate=(a,b)=>stamp(a)<stamp(b)?-1:stamp(a)>stamp(b)?1:0
function answer(list){
 if(!list.length)return exams.length?'Nothing ahead. Past exams are below.':'Add your first exam to see if you have time for it.'
 const rated=list.map(x=>({x,r:P.readiness(x)})),of=n=>rated.filter(o=>o.r.rank===n),short=of(0)[0],tight=of(1)[0],bare=of(2)
 if(short)return title(short.x)+' is short by '+ui.hours((short.r.work-short.r.free)*60)+(of(0).length>1?', and '+plural(of(0).length-1,'other exam')+(of(0).length===2?' is':' are')+' short too.':'.')
 if(tight)return title(tight.x)+' is tight, with '+ui.hours(tight.r.work*60)+' of work and '+ui.hours(tight.r.free*60)+' free.'
 if(bare.length)return bare[0].r.label==='Timetable not set'?'Add your timetable to see if you will be ready.':'Add topics to '+(bare.length===1?title(bare[0].x):plural(bare.length,'exam'))+' to see if you will be ready.'
 return list.length===1?'You have time to get ready for '+title(list[0])+'.':'You have time to get ready for '+(list.length===2?'both exams.':'all '+list.length+' exams.')
}
function dial(list,note='Next exam'){
 const x=list[0];if(!x)return''
 const n=daysTo(x),span=Math.max(30,n),[big,small]=countdown(x)
 return K.panel('<div class="f05-dial">'+K.dial({value:n/span,text:String(big),sub:small||'',marks:list.slice(1).map(daysTo).filter(d=>d!==n&&d<=span).map(d=>d/span),label:title(x)+' '+ui.due(x.date),size:124})+'<div><span class="fx-note">'+note+'</span><button type="button" class="f05-link strong" data-open="exam:'+esc(x.id)+'">'+esc(title(x))+'</button><span class="fx-note">'+esc(ui.date(x.date)+(x.time?', '+x.time:''))+'</span></div></div><p class="fx-note">The ring covers '+span+' days.'+(list.some(o=>daysTo(o)>n&&daysTo(o)<=span)?' Marks show later exams.':'')+'</p>',{cls:'f05-next'})
}
function calendar(list){
 const[y,m]=view.month.split('-').map(Number),first=new Date(y,m-1,1),count=new Date(y,m,0).getDate(),first0=S.weekStartDay(),offset=(first.getDay()-first0+7)%7,next=list[0]?.date
 const on=new Map(),work=new Set(list.flatMap(x=>plan(x).steps.filter(s=>!stepDone(x,s)&&!gone(s)).map(s=>s.date)))
 for(const x of exams)if(!x.archived)on.set(x.date,[...(on.get(x.date)||[]),x])
 const names=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],week=[...names.slice(first0),...names.slice(0,first0)]
 // One day takes part in the Tab order, and arrow keys move between days.
 const stop=[view.day,view.when,today()].find(d=>d?.startsWith(view.month))||view.month+'-01'
 const cells=Array.from({length:count},(_,i)=>{
  const key=view.month+'-'+String(i+1).padStart(2,'0'),has=on.get(key)||[]
  return'<button type="button" data-day="'+key+'" tabindex="'+(key===stop?0:-1)+'" class="'+(has.length?'exam ':'')+(work.has(key)?'work ':'')+(has.length&&key<today()?'past ':'')+(next&&key>today()&&key<next?'run':'')+'"'+(key===today()?' aria-current="date"':'')+' aria-pressed="'+(key===view.when)+'" aria-label="'+esc(ui.date(key,{weekday:'long',day:'numeric',month:'long'})+(has.length?', '+has.map(title).join(', '):'')+(work.has(key)?', planned study':''))+'"><span>'+(i+1)+'</span></button>'
 }).join('')
 const chosen=view.when&&on.get(view.when)||[]
 return K.panel('<div class="f05-week" aria-hidden="true">'+week.map(d=>'<span>'+d[0]+'</span>').join('')+'</div><div class="f05-days" role="group" aria-label="'+esc(first.toLocaleDateString(undefined,{month:'long',year:'numeric'}))+'. Arrow keys move between days" style="--first:'+(offset+1)+'">'+cells+'</div><p class="f05-key"><span class="exam">Exam</span><span class="work">Planned study</span>'+(next&&next>today()?'<span class="run">Until next exam</span>':'')+'</p>'+(chosen.length?'<ul class="fx-list">'+chosen.map(x=>'<li><button type="button" class="f05-link st-link" data-open="exam:'+esc(x.id)+'">'+esc(title(x))+'</button></li>').join('')+'</ul>':'')+'<p class="fx-note">Choose a day to add an exam on it.</p>',
  {title:first.toLocaleDateString(undefined,{month:'long',year:'numeric'}),cls:'f05-cal',actionsHtml:K.button('',{kind:'quiet',small:true,iconName:'chevron-right',attrs:{'data-month':-1,'aria-label':'Previous month'}}).replace('fx-btn','fx-btn f05-flip')+K.button('',{kind:'quiet',small:true,iconName:'chevron-right',attrs:{'data-month':1,'aria-label':'Next month'}})})
}
function groups(shown){
 if(examSort==='attention'){
  const rank=new Map(shown.map(x=>[x,past(x)?-1:({0:0,1:1,2:2,3:3})[P.readiness(x).rank]]))
  return[['',[...shown].sort((a,b)=>rank.get(a)-rank.get(b)||byDate(a,b))]]
 }
 if(examSort==='subject')return[...new Set(shown.map(x=>x.subject||'No subject'))].sort().map(s=>[s,shown.filter(x=>(x.subject||'No subject')===s)])
 if(examSort==='category')return EXAM_CATS.map(c=>[c.label,shown.filter(x=>examCat(x).id===c.id)])
 return[['This week',shown.filter(x=>daysTo(x)<=7)],['Later',shown.filter(x=>daysTo(x)>7)]]
}
// What each type holds: exams still to come, and exams that are over, rated or not.
const inType=(x,id)=>id==='all'||examCat(x).id===id
const tally=id=>{const list=exams.filter(x=>inType(x,id)),n=list.filter(current).length;return n+' current, '+(list.length-n)+' past'}
const typeName=id=>id==='all'?'All types':EXAM_CATS.find(c=>c.id===id)?.label||'All types'
const typesNow=()=>EXAM_CATS.filter(c=>c.id===examFilter||exams.some(x=>examCat(x)===c))
function page(){
 const fit=x=>inType(x,examFilter),open=exams.filter(x=>x.date&&!closed(x)).sort(byDate),coming=open.filter(ahead),now=open.filter(current),asked=open.filter(x=>!current(x)&&fit(x)).reverse(),done=exams.filter(x=>closed(x)&&fit(x)).sort((a,b)=>byDate(b,a))
 const shown=now.filter(fit),list=groups(shown).filter(g=>g[1].length),undated=exams.filter(x=>!x.date&&!closed(x)&&fit(x)),part=examFilter!=='all',types=typesNow()
 const lead=[...coming].sort((a,b)=>P.readiness(a).rank-P.readiness(b).rank||byDate(a,b))[0]
 const bar=part||now.length>1||types.length>1?'<div class="f05-bar">'+K.seg('sort',SORTS.map(([id,l])=>({id,label:l})),examSort,'Sort exams')+'<div class="fx-actions">'+(part||types.length>1?K.button(part?typeName(examFilter)+' · '+shown.length+' current':'All types',{kind:'quiet',small:true,attrs:{'data-filter':true,'aria-label':'Exam types, showing '+typeName(examFilter)+', '+tally(examFilter)}}):'')+(part&&shown.length?K.button('Show all types',{kind:'quiet',small:true,attrs:{'data-allcats':true}}):'')+K.button(examView==='boxes'?'Show as list':'Show as boxes',{kind:'quiet',small:true,attrs:{'data-view':examView==='boxes'?'strips':'boxes'}})+'</div></div>':''
 const unrated=view.queue??asked.length<=3
 return K.head('Exams',{sub:(part?'All types: ':'')+answer(coming)})+'<div class="f05-grid"><div class="f05-main">'+composer()+bar+
  (shown.length?list.map(([name,items])=>(name&&(list.length>1||examSort!=='date')?'<h3 class="f05-group">'+esc(name)+' <small>'+items.length+'</small></h3>':'')+'<div class="f05-list'+(examView==='boxes'?' boxes':'')+'">'+items.map(x=>examRow(x,lead)).join('')+'</div>').join(''):
   '<div class="fx-panel">'+K.empty(part?'No current '+typeName(examFilter).toLowerCase()+' exams.':exams.length?'No exams ahead. Type the next one above, or paste a datesheet.':'Exams you add show here with the work left and the free time before them.',part?K.button('Show all types',{attrs:{'data-allcats':true}}):K.button('Paste a datesheet',{kind:'primary',attrs:{'data-sheet':true}}),'graduation-cap')+'</div>')+
  (undated.length?'<h3 class="f05-group">No date</h3><ul class="fx-list fx-panel">'+undated.map(pastRow).join('')+'</ul>':'')+
  (asked.length?'<details class="fx-panel f05-queue" data-key="f05-queue"'+(unrated?' open':'')+'><summary>How did they go? <small>'+asked.length+'</small></summary><ul class="fx-list">'+asked.map(pastRow).join('')+'</ul></details>':'')+
  (done.length?'<details class="fx-panel f05-pastbox" data-key="f05-past"'+(examPastOpen?' open':'')+'><summary>Past exams <small>'+done.length+'</small></summary><ul class="fx-list">'+done.map(pastRow).join('')+'</ul></details>':'')+
  '</div><aside class="f05-side" aria-label="Calendar and next exam">'+dial(coming,part?'Next exam, all types':'Next exam')+calendar(coming)+'</aside></div>'
}
// Moves focus to a day, and turns the calendar when the day is in another month.
function toDay(date){
 view.day=date
 if(date.slice(0,7)!==view.month){view.month=date.slice(0,7);render()}
 for(const b of /** @type {NodeListOf<HTMLElement>} */(host.querySelectorAll('.f05-days [data-day]'))){b.tabIndex=b.dataset.day===date?0:-1;if(!b.tabIndex){b.focus({preventScroll:true});b.scrollIntoView({block:'nearest'})}}
}
let shown='',dirty=true,waiting=0
function render(force=false,ahead=false){
 memo=new Map()
 if(!ahead&&document.body.dataset.activeSub!=='exams'){dirty=true;return}
 const html=page()
 if(!force&&html===shown&&!dirty){drawSheet();return}
 if(K.draw(host,html)){shown=html;dirty=false;reorder(host);drawReading()}
 else{shown='';clearTimeout(waiting);waiting=setTimeout(()=>render(true),200)}
 drawSheet()
}
let queued=false
const queue=()=>{if(!queued){queued=true;queueMicrotask(()=>{queued=false;render()})}}

// ---------- Page events ----------

function wire(root){
 const on=(name,fn)=>K.on(root,'click','[data-'+name+']',(el,e)=>fn(el.getAttribute('data-'+name),el,e)),with_=(name,fn)=>on(name,(id,el)=>{const x=find(id);if(x)fn(x,el)})
 on('add',addLine);on('form',()=>{const r=view.text.trim()&&readLine(view.text,{date:view.when||undefined});let fill
  if(r){const f=fieldsFrom({...r,chips:r.chips}),kind=f.kind||'';fill=Object.fromEntries(Object.entries({cat:f.cat,subject:f.subject,kind,kindText:kind==='other'?label(f):'',mode:f.mode||'theory',date:f.date||view.when,time:f.time||'',durationMin:f.durationMin||'',room:f.room||''}).filter(([,v])=>v))}
  openForm(null,fill)})
 on('sheet',()=>datesheet());on('cleardate',()=>{view.when='';render();$('f05-line').focus()});on('offer',takeOffer)
 on('sort',id=>setExamSort(id));on('view',id=>setExamView(id));on('allcats',()=>{setExamFilter('all');land('[data-filter]','.f05-exam','#f05-line')})
 on('filter',(_,el)=>ui.menu(el,[{id:'all'},...typesNow()].map(c=>({label:(examFilter===c.id?'✓ ':'')+typeName(c.id),detail:tally(c.id),run:()=>setExamFilter(c.id)})),'Show'))
 with_('topics',x=>toggleTopics(x));with_('plan',planSheet);with_('repair',repairSheet);with_('delete',x=>deleteExam(x.id));with_('why',whyPopover);with_('kind',kindMenu);with_('ratemenu',rateMenu);with_('weaktopics',weakTopics);with_('link',linkMenu)
 with_('marks',enterMarks);with_('reappear',x=>openForm(null,{cat:'reappear',subject:x.subject,kind:'end',mode:x.mode||'theory'}))
 with_('copy',x=>{const from=source(x);if(from){copyTopics(x,from);if(!phone())view.open.add(String(x.id));stay(x.id,'[data-topics]')}})
 with_('notnow',x=>{S.undo.run('Plan notice hidden for today',()=>S.links.dismiss(repairKey(x),{until:today()}));render();row(x.id)?.focus({preventScroll:true})})
 on('rate',(n,el)=>{const x=find(el.closest('[data-ref^="exam:"]').dataset.id);if(x)rate(x,+n)})
 on('start',id=>{const hit=topicAt(id);if(hit)start(hit.x,hit.t,P.topicMinutes(hit.t))})
 on('startpart',(part,el)=>start(find(el.closest('[data-ref^="exam:"]').dataset.id),null,PARTS[part].minutes))
 on('markdone',id=>{setTopic(id,{done:true},topicAt(id).t.name+' done');render();root.querySelector('[data-done="'+CSS.escape(id)+'"]')?.focus({preventScroll:true})})
 on('conf',(id,el)=>{const{t}=topicAt(id);menuFor(el,t.name,[...Object.entries(confidence).map(([k,l])=>({label:(t.confidence===k?'✓ ':'')+l,detail:({low:60,medium:45,high:20})[k]+' min',run:()=>setTopic(id,{confidence:k},t.name+' set to '+l.toLowerCase()+' confidence')})),t.confidence&&{label:'Not set',run:()=>setTopic(id,{confidence:null},t.name+' confidence cleared')}],'Confidence')})
 on('addtopic',(id,el)=>{const input=el.parentElement.querySelector('input');saveTopics(find(id),input.value);$('f05-topic-'+id)?.focus({preventScroll:true})})
 on('month',(by,el)=>{const[y,m]=view.month.split('-').map(Number);view.month=localDate(new Date(y,m-1+ +by,1)).slice(0,7);render();studyPulse(host.querySelector('.f05-days'),5,230)})
 on('day',key=>{if(view.when===key){view.when='';render()}else compose(view.text,key)})
 root.addEventListener('input',e=>{const t=/** @type {any} */(e.target);if(t.id==='f05-line'){view.text=t.value;view.problem='';drawReading()}
  // Typing again takes the notice away.
  else if(t.dataset?.newtopic&&view.note){view.note=null;t.removeAttribute('aria-invalid');const note=t.closest('.f05-topics').querySelector('.f05-topicnote');if(note)note.textContent='';shown=''}})
 root.addEventListener('change',e=>{
  const t=/** @type {any} */(e.target)
  if(t.dataset.done)setTopic(t.dataset.done,{done:t.checked},topicAt(t.dataset.done)?.t.name+(t.checked?' done':' reopened'))
  if(t.dataset.part&&!setPart(find(t.closest('[data-exam]').dataset.exam),t.dataset.part,t.checked))t.checked=!t.checked
 })
 root.addEventListener('keydown',e=>{
  const t=/** @type {any} */(e.target)
  if(e.key==='Enter'&&t.id==='f05-line'){e.preventDefault();addLine()}
  else if(e.key==='Escape'&&t.id==='f05-line'&&(view.text||view.when)){e.preventDefault();clearLine();render()}
  else if(e.key==='Enter'&&t.dataset?.newtopic){e.preventDefault();saveTopics(find(t.dataset.newtopic),t.value)}
 })
 root.addEventListener('paste',e=>{
  const t=/** @type {any} */(e.target),text=e.clipboardData?.getData('text')||''
  if(!text.trim().includes('\n'))return
  if(t.id==='f05-line'){e.preventDefault();datesheet(text)}
  else if(t.dataset?.newtopic){e.preventDefault();saveTopics(find(t.dataset.newtopic),text)}
 })
 // The date field carries quick moves.
 root.addEventListener('focusin',e=>{
  const t=/** @type {any} */(e.target)
  if(t.id!=='st-edit'||t.name!=='date'||t.parentElement.querySelector('.f05-bump'))return
  const box=document.createElement('span');box.className='f05-bump'
  // The native field writes the date the browser's way, so the app's wording sits beside the moves.
  const said=document.createElement('span');said.className='f05-said';said.setAttribute('aria-hidden','true')
  const say=()=>{said.textContent=/^\d{4}-\d{2}-\d{2}$/.test(t.value)?ui.date(t.value):''}
  say();t.addEventListener('input',say);box.append(said)
  for(const[text,n]of[['+1 day',1],['+1 week',7]]){
   const b=document.createElement('button');b.type='button';b.className='fx-chip';b.textContent=String(text);b.tabIndex=-1
   b.onpointerdown=ev=>ev.preventDefault()
   b.onclick=()=>{t.value=P.addDays(t.value||today(),+n);t.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Enter',bubbles:true}))}
   box.append(b)
  }
  t.after(box)
 })
 // The topics sheet redraws once an open field closes.
 root.addEventListener('focusout',()=>setTimeout(()=>{if(root.dataset.stale&&!root.querySelector('.st-inline'))root===host?render(true):drawSheet()},30))
}
K.on(host,'click','.f05-queue>summary',el=>{view.queue=!el.parentElement.open})
host.addEventListener('toggle',e=>{const t=/** @type {any} */(e.target);if(t.dataset?.key==='f05-past')examPastOpen=t.open},true)

// ---------- Shared surfaces ----------

const SAYS={date:(x,v)=>title(x)+' moved to '+ui.date(v),time:(x,v)=>title(x)+(v?' starts at '+v:' has no time now'),room:(x,v)=>title(x)+(v?' is in room '+v:' has no room now'),seat:(x,v)=>title(x)+(v?' has seat '+v:' has no seat now'),durationMin:(x,v)=>title(x)+(v?' lasts '+v+' min':' has no set length now')}
const field=(name,text,more={})=>({[name]:{label:text,get:id=>find(id)?.[name]??'',set:(id,v)=>{const x=find(id),also=setFields(x,{[name]:v===''?null:v});saveExams();queue();tell(SAYS[name](x,v),also)},...more}})
ui.editable('exam',{
 ...field('date','Exam date',{type:'date',required:true}),...field('time','Exam time',{type:'time'}),...field('room','Room',{maxlength:40}),...field('seat','Seat',{maxlength:40}),
 ...field('durationMin','Exam length',{type:'number',min:5,max:600,step:5}),
 subject:{label:'Exam subject',type:'subject',other:false,required:true,get:id=>find(id)?.subject||'',set:(id,v)=>{const x=find(id),was=title(x),also=setFields(x,{subject:v,subjectId:exact(v),name:x.name===x.subject+' Exam'?v+' Exam':x.name});saveExams();queue();tell(was+' is now '+title(x),also)}}
})
ui.editable('topic',{
 name:{label:'Topic name',required:true,maxlength:200,get:id=>topicAt(id)?.t.name||'',set:(id,v)=>{const{x,t}=topicAt(id),was=t.name,also=follow(x,()=>{t.name=v});saveExams();queue();tell(was+' is now '+v,also,repeats(x,[v]))}},
 minutes:{label:'Topic minutes',type:'number',min:5,max:600,step:5,get:id=>P.topicMinutes(topicAt(id).t),set:(id,v)=>{const{t}=topicAt(id);if(v)t.estimatedMinutes=v;else delete t.estimatedMinutes;saveExams();queue();tell(t.name+' set to '+P.topicMinutes(t)+' min')}}
})
const anchorFor=(kind,id)=>document.querySelector('[data-more="'+CSS.escape(kind+':'+id)+'"]')||document.activeElement
S.actions.register('exam',x=>{
 const live=ahead(x),t=(x.topics||[]).find(t=>!t.done),links=markLinks(x)
 return[
  live&&{id:'f05-start',label:'Start studying',run:()=>start(x,t,t?P.topicMinutes(t):45)},
  live&&daysTo(x)>0&&{id:'f05-plan',label:'Plan study time',letter:'P',run:()=>planSheet(x)},
  live&&broken(x)&&{id:'f05-repair',label:'Review plan change',run:()=>repairSheet(x)},
  {id:'f05-topics',label:'Topics',run:()=>{S.open({kind:'exam',id:x.id});if(!view.open.has(String(x.id))||phone())toggleTopics(x,true)}},
  {id:'f05-edit',label:'Edit all details',run:()=>openForm(x.id)},
  {id:'f05-another',label:'Add another '+x.subject+' exam',run:()=>{view.sticky=subjectId(x);compose(x.subject+' ')}},
  {id:'f05-rate',label:x.rating?'Change rating':'How did it go?',disabled:!past(x)&&x.date>today(),run:()=>rateMenu(x,anchorFor('exam',x.id))},
  S.marks?.needFor&&linkChoices(x).length&&{id:'f05-link',label:links.length?'Change Marks link':'Link to Marks',run:()=>linkMenu(x,anchorFor('exam',x.id))},
  links.length&&{id:'f05-unlink',label:'Unlink from Marks',run:()=>S.links.remove(links[0].id)},
  live&&(plan(x).tasks.length||plan(x).steps.length)&&{id:'f05-notices',label:x.planPrefs?.repairs===false?'Turn plan notices on':'Turn plan notices off',run:()=>change('Plan notices '+(x.planPrefs?.repairs===false?'on':'off')+' for '+title(x),()=>{x.planPrefs={...x.planPrefs,repairs:x.planPrefs?.repairs===false}})},
  {id:'f05-delete',label:'Delete',danger:true,run:()=>deleteExam(x.id)}]
})
S.actions.register('topic',(_,id)=>{
 const hit=topicAt(id);if(!hit)return[]
 const{x,t}=hit,i=x.topics.indexOf(t),move=to=>{change(t.name+' moved',()=>{x.topics=x.topics.filter(o=>o!==t);x.topics.splice(to,0,t)});render()}
 const deck=codeOf(x),cards=!S.replaced.has('F08')
 return[
  ahead(x)&&!t.done&&{id:'f05-t-start',label:'Start '+P.topicMinutes(t)+' min',run:()=>start(x,t,P.topicMinutes(t))},
  {id:'f05-t-task',label:'Add task',run:()=>topicTask(x,t)},
  cards&&{id:'f05-t-card',label:'Add card',run:()=>topicCard(x,t)},
  cards&&Object.values(v7.srs[deck]||{}).some((/** @type {any} */c)=>S.cards?.isDue?.(c)??!(c.due>Date.now()))&&{id:'f05-t-review',label:'Review '+deck+' cards',run:()=>window.v7StartReviewDeck(deck)},
  {id:'f05-t-up',label:'Move up',disabled:!i,run:()=>move(i-1)},{id:'f05-t-down',label:'Move down',disabled:i===x.topics.length-1,run:()=>move(i+1)},
  {id:'f05-t-remove',label:'Remove',danger:true,run:()=>removeExamTopic(x.id,i)}]
})
S.facts.register('exam','prep',x=>{
 const out=[],live=ahead(x),topics=x.topics||[],{tasks,steps}=plan(x),open=tasks.filter(t=>!t.completed),id=subjectId(x)
 if(live&&topics.length)out.push({text:topics.filter(t=>t.done).length+' of '+plural(topics.length,'topic'),open:'exam:'+x.id,home:true})
 if(live){
  const b=P.block(x.date,'ex-'+x.id),clash=b&&b.clashes.map(c=>P.block(x.date,c)).find(Boolean)
  if(clash)out.push({text:'Clashes with '+(clash.title||clash.activity)+(clash.kind==='class'?' class':'')+' at '+P.clock(clash.start),tone:'warn',open:clash.origin==='exam'?'exam:'+clash.examId:clash.origin==='makeup'?'feature:attendance':'block:'+x.date+'~'+clash.id})
  const next=steps.find(s=>!gone(s)&&!stepDone(x,s)&&s.block.state!=='skipped')
  if(next)out.push({text:'Next block '+ui.date(next.date)+', '+P.clock(next.block.start),open:'block:'+next.key})
  if(tasks.length)out.push({text:(tasks.length-open.length)+' of '+plural(tasks.length,'plan task')+' done',open:'task:'+(open[0]||tasks[0]).id})
 }
 const s=id&&S.sessions.list({subjectId:id})[0]
 if(live&&s)out.push({text:'Studied '+ui.due(S.sessions.day(s)),open:'session:'+s.id})
 return out
})
S.facts.register('task','exam',t=>{const x=t.examPlanId!=null&&find(t.examPlanId);return x?{text:title(x)+' '+ui.date(x.date),open:'exam:'+x.id,why:'Part of this exam plan'}:[]})
S.facts.register('topic','tasks',t=>{const list=S.links.for('topic',t.id,'task-topic').map(l=>todos.find(k=>String(k.id)===String(l.other.id))).filter(k=>k&&!k.completed&&live(k));return list.length?{text:plural(list.length,'open task'),open:'task:'+list[0].id}:[]})
S.onOpen('exams',({kind,record,action,fields})=>{
 const x=kind==='topic'?find(record?.examId):kind==='exam'?find(record?.id):null
 if(x){
  if(examFilter!=='all'&&examCat(x).id!==examFilter)examFilter='all'
  if(closed(x))examPastOpen=true
  else if(!current(x))view.queue=true
  if(kind==='topic'&&!phone())view.open.add(String(x.id))
 }
 dirty=true;render()
 const box=x&&host.querySelector(closed(x)?'.f05-pastbox':current(x)?null:'.f05-queue');if(box)box.setAttribute('open','')
 if(kind==='topic'&&phone()&&x)toggleTopics(x,true,false)
 if(!x&&action==='add')openForm(null,fields&&Object.fromEntries(['cat','subject','kind','mode','date'].filter(k=>fields[k]).map(k=>[k,fields[k]])))
 if(x&&action==='edit')openForm(x.id)
 if(x&&action==='plan')planSheet(x)
})
S.commands.register({id:'f05-exam',title:'Add an exam',words:'exam mte ete datesheet',args:'subject type date time',preview:text=>{const r=text&&readLine(text,{plain:true});return r?r.problem||'Exam: '+summary(fieldsFrom(r)):'Open the exam line'},run:text=>{const r=text&&readLine(text,{plain:true}),u=r&&!r.problem?C.commit(r):null;if(!u?.ok)compose(text||'');return u}})
const focused=e=>e.target.closest?.('.f05-exam')
S.keys.register({key:'a',scope:'exams',label:'Add an exam',run:()=>$('f05-line')?.focus()})
S.keys.register({key:'Enter',scope:'exams',label:'Show topics',when:e=>e.target.matches?.('.f05-exam'),run:e=>toggleTopics(find(focused(e).dataset.id))})
S.keys.register({key:'p',scope:'exams',label:'Plan the exam',when:focused,run:e=>planSheet(find(focused(e).dataset.id))})
for(const[key,label,by]of /** @type {[string,string,number][]} */([['ArrowLeft','Previous day in the calendar',-1],['ArrowRight','Next day in the calendar',1],['ArrowUp','Same day a week earlier',-7],['ArrowDown','Same day a week later',7]]))
 S.keys.register({key,scope:'exams',label,when:e=>e.target.matches?.('.f05-days [data-day]'),run:e=>toDay(P.addDays(e.target.dataset.day,by))})
S.keys.register({key:'e',scope:'exams',label:'Edit the exam date',when:focused,run:e=>{const b=focused(e).querySelector('[data-edit$=":date"]');if(b)ui.edit(b)}})

// ---------- Legacy names ----------

Object.assign(window,{
 renderExamCountdown:()=>queue(),
 setExamFilter:id=>{examFilter=id;render()},
 setExamSort:id=>{examSort=id;examSavePrefs();render()},
 setExamView:id=>{examView=id;examSavePrefs();render()},
 createExamStudyPlan:id=>{const x=find(id);if(x)planSheet(x)},
 showExamTopicsChecklist:id=>{const x=find(id);if(x)toggleTopics(x,true)},
 addExamTopic:(id,text)=>{const x=find(id);if(x)saveTopics(x,text??/** @type {any} */($('f05-topic-'+id))?.value??'')},
 toggleExamTopic:(id,i)=>{const t=find(id)?.topics?.[i];if(t)setTopic(t.id,{done:!t.done},t.name+(t.done?' reopened':' done'))},
 removeExamTopic:(id,i)=>{const x=find(id),t=x?.topics?.[i];if(t)removeTopic(x,t)}
})
S.exams={form:(id,prefill)=>openForm(id??null,prefill),plan:id=>createExamStudyPlan(id),topics:id=>showExamTopicsChecklist(id),compose,datesheet,title,broken:id=>{const x=find(id);memo.clear();return x?broken(x):null}}

// ---------- Startup ----------

wire(host)
syncParts()
S.on('todosState_v4',syncParts)
S.on(['exams_v1','todosState_v4','study_links_v1','study_schedule_dates_v1','scheduleState_v4','study_term_v1','study_sessions_v1','settings_v4','study_subjects_v1','marksState_v1','studypro_v7_srs','attendanceState_v1'],queue)
S.tick(()=>queue())
document.addEventListener('studyview',e=>{
 if(/** @type {CustomEvent} */(e).detail==='exams')render()
 // An action in the topics sheet can lead to another section, which must not stay behind the sheet.
 else view.sheet?.sheet.close()
})
render()
if(dirty)ui.prepare(()=>{if(dirty)render(false,true)})
ui.prepareLayout(host)
})()
