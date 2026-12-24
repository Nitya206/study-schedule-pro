// Focus and timers. One live session, stored as timestamped segments in study_live_session_v1.
// Every clock and total is worked out from those timestamps, so sleep and reloads lose nothing.
//
// Study.session
//  start({subjectId|subject, taskId, topicId, examId, blockId, minutes|method|plan, origin, reason, goal, go, focus, toast}) → true when it started,
//    false when a running session was moved to it or stays, and {ok:false, problem} for a length outside 1 to 180 minutes.
//    method is '30/12/5', '25' or 'open'. go opens the Timer. With no length the default method is used.
//  play(taskId)        starts a task at once, or moves the running session to it
//    Every start path ends a quick break, names both sides of a switch, and names the open task that a waiting task needs first.
//  prepare({origin:'kind:id', subjectId, taskId, topicId, method})  opens the Timer with the strip filled in
//  pause() resume() toggle() skip() cancel()
//  finish({at, keep})  → {ok, saved, ids, undo}. at is a timestamp, keep saves less than a minute
//  switchTo({subjectId, taskId}) takeBreak(minutes) setLength(minutes|0) distract(reason) undistract(id) mark(label) takeOver()
//  current()           → null or {id, state, step, title, quick, subjectId, taskId, clock, countedSec, plannedSec, mine, endedAt}. quick marks a break with no study around it
//  running()           → null or {paused, step, studiedSec, taskId, subjectId} for the session of this device
//  methods()           → [{id, name, steps, total, usual}], total in minutes. pickMethod(id) selects one on the Timer for today
//  cycles(filter)      → the cycle log rows whose session still counts. filter is the one of Study.sessions.list
//  on(fn)              calls fn(current()) after every change, and returns a function that stops it
//  strip(host, {origin}) mounts the start strip in another page, and returns a function that removes it
// Study.scene.html()   the lake scene as static markup
;(()=>{
const S=Study,K=S.kit,ui=S.ui,esc=ui.esc,P=S.planner
const LIVE='study_live_session_v1',PREFS='study_focus_prefs_v1',LEDGER='study_sessions_v1',OLD='lobdellState_v4'
/** @type {any} */
const ledger=S.sessions
const COUNTS=new Set(['study','process']),NAMES={study:'Study',process:'Process',break:'Break',pause:'Paused'}
const METHODS=[['30/12/5','Lobdell','lobdell','study, process, break'],['25/0/5','Pomodoro','pomodoro','study, break'],['50/0/10','Deep work','deepwork','study, break'],['90/0/20','Ultradian','ultradian','study, break'],['15/0/3','Sprint','sprint','study, break']]
const SUGGESTED='40/10/5',RESTS=[5,10,15],LONG='Choose a length from 1 to 180 minutes.'
const SOUNDS={white:'White noise',brown:'Brown noise',rain:'Soft rain'}
// A stretch shorter than this many milliseconds never becomes a row of its own.
const BRIEF=5000
const REFS=['subjectId','taskId','topicId','examId','blockId']
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>o?.[k]!=null).map(k=>[k,o[k]]))
// Clock times read HH:MM, like the rest of the app.
const timeOf=ms=>hhmm(ms)
const hhmm=ms=>{const d=new Date(ms);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
const clockText=sec=>{const n=Math.max(0,sec),h=Math.floor(n/3600),two=x=>String(Math.floor(x)).padStart(2,'0');return(h?h+':'+two(n%3600/60):two(n/60))+':'+two(n%60)}
const long=sec=>sec<60?Math.round(sec)+' sec':ui.hours(sec).replace(/(\d+)m$/,(_,m)=>m+' min').replace('h ',' h ').replace(/h$/,' h')
/** @param {any} root @param {string} selector */
const focusOn=(root,selector)=>{const el=root?.querySelector(selector);if(el instanceof HTMLElement)el.focus({preventScroll:true});return el}
const taskOf=id=>id==null?null:todos.find(t=>String(t.id)===String(id))||null
const codeOf=id=>S.subjects.get(id)?.code||'Other'
const subjectName=id=>{const code=codeOf(id);return code==='Other'?'Free study':code}
const clip=(text,n=60)=>{const t=String(text||'').trim();return t.length>n?t.slice(0,n-1).trimEnd()+'…':t}
// How a message names what is timed: a task in quotes, or the subject.
const nameRefs=refs=>{const t=taskOf(refs?.taskId);return t?'"'+clip(t.task||'Task')+'"':subjectName(refs?.subjectId)}
const taskSubject=t=>t.subjectId&&S.subjects.get(t.subjectId)?t.subjectId:S.subjects.byCode(t.subject)?.id||'s-other'

// ---------- Preferences ----------

const RULES={block:true,recommend:true,usual:true,fit:true}
const prefs=()=>{const v=S.read(PREFS,null)||{};return{checkMin:90,wake:true,...v,last:v.last||{},rules:{...RULES,...v.rules}}}
const setPrefs=fn=>{const p={sound:timerSound,...prefs()};fn(p);S.write(PREFS,p)}
const customMethod=()=>{const c=S.read('study_custom_timer',null);return c&&c.work>=1?[c.work,c.process||0,c.break||0].join('/'):null}
const legacyMethod=()=>{const v=localStorage.getItem('pomodoroVariant');return v==='custom'?customMethod():METHODS.find(m=>m[2]===v)?.[0]}
const validMethod=m=>typeof m==='string'&&(m==='open'||/^\d+(\/\d+\/\d+)?$/.test(m)&&+m.split('/')[0]>=1&&+m.split('/')[0]<=180)
const defaultMethod=()=>[settings.focusMethod,legacyMethod()].find(validMethod)||'30/12/5'
const planOf=method=>{
 if(method==='open')return[{step:'study',sec:0}]
 const n=method.split('/').map(Number)
 return[{step:'study',sec:n[0]*60},{step:'process',sec:(n[1]||0)*60},{step:'break',sec:(n[2]||0)*60}].filter(x=>x.sec)
}
const methodName=m=>m==='open'?'Open-ended':m.includes('/')?m.split('/').filter(x=>+x).join('/'):m+' min'
const methodKind=m=>METHODS.find(x=>x[0]===m)?.[1]||(planOf(m).length>1?'Custom':'')
const methodTitle=m=>[methodKind(m),methodName(m)].filter(Boolean).join(' ')
const minutesOf=m=>planOf(m).reduce((n,x)=>n+x.sec,0)/60
const methodLine=(m,total=minutesOf(m))=>m==='open'?'Open-ended · counts up like a stopwatch':planOf(m).length>1?methodTitle(m)+' · '+total+' min':methodName(m)+' · one stretch'
// The method picked on the Timer is kept for the day. A length offered for one session stands before it until a session starts.
const pickedMethod=()=>{const p=prefs(),x=[p.once,p.pick].find(x=>x&&x.day===localDate()&&validMethod(x.method));return x?x.method:null}
const setPick=(method,once=false)=>{
 draft.method=method
 try{S.quietly(()=>setPrefs(p=>{const x={day:localDate(),method};if(once)p.once=x;else{p.pick=x;delete p.once}}));delete draft.method}catch{}
}
const WHOLE='Use whole minutes.'
// A typed length shows on the dial at once. It is kept when the field is left or the session starts.
const typedMethod=()=>{const n=+draft.typed;return draft.typed&&Number.isInteger(n)&&n>=1&&n<=180?String(n):null}
const typedProblem=()=>!draft.typed||typedMethod()?'':Number.isInteger(+draft.typed)?LONG:WHOLE
const stepsProblem=n=>n.some(x=>Number.isFinite(x)&&!Number.isInteger(x))?WHOLE:!(n[0]>=1&&n[0]<=180)?'Study takes 1 to 180 min.':n.slice(1).some(x=>!(x>=0&&x<=60))?'Process and break take 0 to 60 min each.':''

// ---------- Live session ----------

// null until the device store answers. An empty id means the store is not available.
/** @type {string|null} */
let me=null
const live=()=>{const l=S.read(LIVE,null);return l&&Array.isArray(l.segments)&&l.segments.length&&Array.isArray(l.plan)?l:null}
const mine=l=>me===null||!l.device||l.device===me
const tail=l=>l.segments[l.segments.length-1]
const length=(s,now)=>Math.max(0,((s.end??now)-s.start)/1000)
const spent=(l,p,now)=>(l.plan[p]?.done||0)+l.segments.reduce((n,s)=>s.p===p&&s.step!=='pause'?n+length(s,now):n,0)
const counted=(l,now)=>l.segments.reduce((n,s)=>COUNTS.has(s.step)?n+length(s,now):n,0)
const limit=(l,p)=>l.plan[p]?.sec||l.plan[p]?.check||prefs().checkMin*60
const plannedOf=l=>l.plan.reduce((n,x)=>COUNTS.has(x.step)?n+(x.sec||0):n,0)
// A quick break has no study around it. Resting is any break with no study after it.
const quick=l=>l.plan.every(x=>x.step==='break')
const resting=l=>!l.plan.slice(tail(l).p).some(x=>COUNTS.has(x.step))
const titleOf=l=>quick(l)?'Break':nameRefs(tail(l))
const isOpen=l=>l.method==='open'&&!quick(l)
const plainTitle=l=>quick(l)?'Break':taskOf(tail(l).taskId)?.task||subjectName(tail(l).subjectId)
// The method of a running session with its present lengths. A break added by hand splits a step in two, and the parts are joined here.
function runLine(l){
 if(quick(l))return'Quick break · '+Math.max(1,Math.round(plannedAll(l)/60))+' min'
 const sums={study:0,process:0,break:0}
 let added=0
 l.plan.forEach((x,i)=>{if(x.step==='break'&&l.plan[i-1]?.cut&&l.plan[i+1]?.step===l.plan[i-1].step)added+=x.sec;else sums[x.step]+=x.sec})
 const n=[sums.study,sums.process,sums.break].map(x=>Math.round(x/60)),now=n[1]||n[2]?n.join('/'):String(n[0]),total=Math.round(plannedAll(l)/60),extra=added?', with '+Math.round(added/60)+' min of added break':''
 if(l.plan.some(x=>!x.sec))return l.method==='open'||!validMethod(l.method)?methodLine('open'):methodTitle(l.method)+' · still running'
 if(!validMethod(now))return'Short stretch · '+long(plannedAll(l))
 return now===l.method||!METHODS.some(x=>x[0]===l.method)?methodLine(now,total)+extra:methodKind(l.method)+', changed to '+methodName(now)+' · '+total+' min'+extra
}
const plannedAll=l=>l.plan.reduce((n,x)=>n+(x.sec||0),0)
const push=(l,step,start,p,refs)=>l.segments.push({id:l.id+'-s'+(l.segments.length+1),step,...pick(refs||tail(l),REFS),start,p})

// Replays the plan up to now. It returns the last step change, or null.
function advance(l,now){
 let moved=null
 while(l.state==='running'){
  const s=tail(l),end=Math.round(s.start+Math.max(0,limit(l,s.p)-spent(l,s.p,s.start))*1000)
  if(now<end)break
  const next=l.plan[s.p+1]
  s.end=end
  if(next)push(l,next.step,end,s.p+1)
  else l.state='ended'
  moved={at:end,from:s.step,to:next?.step||null}
 }
 return moved
}
function save(l){S.write(LIVE,l);sync()}
const failed=()=>showToast('Not saved. Check the free space in this browser.','error')
/** @param {string} label @param {(l:any,now:number)=>any} fn @param {any} [options] */
function change(label,fn,options={toast:false}){
 const l=live()
 if(!l)return false
 if(!mine(l)){elsewhere();return false}
 try{
  return S.undo.run(label,()=>{
   const now=Date.now()
   advance(l,now)
   if(fn(l,now)===false)return false
   save(l)
   return true
  },options).result
 }catch(error){console.warn('[Study] session not saved',error);failed();return false}
}
const elsewhere=()=>showToast('This session is running on another device.','info',{label:'Take over',fn:takeOver})
function takeOver(){
 const l=live()
 if(!l||mine(l))return false
 return S.undo.run('Session moved to this device',()=>{l.device=me;advance(l,Date.now());save(l);return true}).result
}

// ---------- Undo ----------

// Time ends steps by itself. Undo takes back what the student did, so it starts from the session as the last action left it.
const aged=new Map()
function undoWith(undo){
 const now=localStorage.getItem(LIVE),was=live(),end=was&&structuredClone(was)
 let then=now
 while(aged.has(then))then=aged.get(then)
 const put=text=>S.quietly(()=>localStorage.setItem(LIVE,text))
 if(then!==now)put(then)
 const done=undo()
 if(then!==now&&localStorage.getItem(LIVE)===then){put(now);sync();render()}
 if(!done||!end||!mine(end)||quick(end)||S.read(LEDGER,[]).some(r=>r.groupId===end.id))return done
 // Undoing a start, or a step such as a resume, can drop counted time. The notice names it and can bring it back.
 const at=Date.now(),next=live(),left=next?.id===end.id?structuredClone(next):null
 advance(end,at)
 if(left)advance(left,at)
 if(counted(end,at)-(left?counted(left,at):0)>=60)offerBack(was,end,left,at)
 return done
}
// The study segments of the undone session that the present one no longer holds.
const lostOf=(end,left,at)=>({...end,segments:end.segments.filter(s=>!left?.segments.some(x=>x.id===s.id&&x.step===s.step&&(x.end??at)>=(s.end??at)))})
function offerBack(was,end,left,at){
 const lost=counted(end,at)-(left?counted(left,at):0),part=lostOf(end,left,at)
 showToast(long(lost)+' of '+studied(part,rowsFrom(part,at))+(left?' no longer counted':' not saved'),'warning',{label:'Put it back',fn:()=>{if(putBack(was)===null)offerBack(was,end,left,at)}})
}
// Returns null when the browser refused the save, so the offer stays.
function putBack(was){
 const l=live(),now=Date.now(),same=l?.id===was.id
 if(!same&&S.read(LEDGER,[]).some(r=>r.groupId===was.id)){showToast('That session is already saved. Correct its time in Logs.','warning');return false}
 if(l&&!same){
  advance(l,now)
  if(!mine(l)||l.state!=='ended'&&!resting(l)){showToast('Finish the running session first.','warning');return false}
 }
 const back=structuredClone(was)
 // What was added after the undo stays.
 if(same)for(const k of ['distractions','markers'])back[k]=[...(back[k]||[]),...(l[k]||[]).filter(x=>!(back[k]||[]).some(y=>y.id===x.id))]
 const r=S.undo.run('Session put back',()=>{
  // Study before a closing break is saved, as it was at the start that comes back.
  if(l&&!same&&!quick(l)){const stop=l.state==='ended'?tail(l).end:now;if(counted(l,stop)>=60)settle(l,stop)}
  save(back);aged.delete(localStorage.getItem(LIVE))
 })
 if(!r.ok)return null
 asked='';tick();render()
 return true
}
const undoLast=S.undo.last,undoList=S.undo.list
S.undo.last=()=>undoWith(undoLast)
S.undo.list=()=>undoList().map(e=>({...e,undo:()=>undoWith(e.undo)}))
// Undo on a notice about the session goes the same way.
document.addEventListener('click',e=>{
 const b=e.target instanceof Element&&e.target.closest('#toastContainer .toast-action'),t=/** @type {any} */(b&&b.closest('.toast')),entry=t?.studyEntry
 if(b?.textContent!=='Undo'||!entry?.keys.includes(LIVE))return
 const own=S.undo.list().find(x=>x.at===entry.at&&x.label===entry.label)
 if(!own)return
 e.preventDefault();e.stopImmediatePropagation()
 t.remove();own.undo()
},true)

// ---------- Starting ----------

function checkFor(task){
 return Math.max(1,(task&&+task.estimatedMinutes>0?P.left(task):0)||prefs().checkMin)*60
}
// Starting is allowed while an earlier task is open. The notice names it.
function warnWaiting(task){
 const first=task&&P.waitsFor(task)
 if(first)showToast('"'+clip(task.task,40)+'" waits for "'+clip(first.task,40)+'"','warning',{label:'Start that instead',fn:()=>play(first.id)})
}
// Names what is running, for a start that names nothing to switch to.
function busy(l,o={}){
 if(o.go)jump('timer')
 const paused=l.state==='paused',text=titleOf(l)+(paused?' is paused.':' is running.')+' Finish it before you start another session.'
 showToast(text,'info',paused?{label:'Resume',fn:resume}:onScreen()?undefined:{label:'Open Timer',fn:()=>jump('timer')})
 return false
}
/** @param {any} [o] */
function start(o={}){
 const l=live(),now=Date.now()
 if(l&&!mine(l)){elsewhere();return false}
 if(l)advance(l,now)
 const task=taskOf(o.taskId),subject=task?taskSubject(task):o.subjectId||S.subjects.byCode(o.subject||'')?.id||'s-other'
 const usual=defaultMethod()
 // A record can ask for more than one step allows. Typed lengths are checked instead.
 const asks=o.minutes==null?null:Math.round(REFS.slice(1).some(k=>o[k]!=null)?Math.min(180,Math.max(1,o.minutes)):+o.minutes)
 let method=o.method||(asks==null?usual:String(asks)),plan=o.plan
 if(!plan){
  if(!validMethod(method))return{ok:false,problem:LONG}
  plan=planOf(method)
 }else method=o.method||'plan'
 // One session runs at a time, so a start during study moves that session. A break with no study after it ends.
 const over=l&&l.state!=='ended'&&resting(l)
 if(l&&l.state!=='ended'&&!over){
  if(!task&&!o.subjectId&&!o.subject)return busy(l,o)
  moveTo({subjectId:subject,...pick(o,['topicId','examId','blockId']),taskId:task?.id},o)
  return false
 }
 plan=plan.map(x=>x.sec?{...x}:{...x,sec:0,check:x.check||checkFor(task)})
 const here=P.current(new Date(now)),block=o.blockId||(here&&here.subjectId===subject&&here.kind!=='class'?here.id:null)
 const refs=pick({subjectId:subject,taskId:task?.id,topicId:o.topicId,examId:o.examId??task?.examPlanId,blockId:block},REFS)
 const goal=o.goal??(draft.goal||''),only=plan.every(x=>x.step==='break')
 // Study before the closing break is saved, unless it is under a minute.
 const stop=l?over?now:tail(l).end:0,done=l&&!quick(l)?counted(l,stop):0,saves=!!l&&(over?done>=60:done>0)
 const before=!l?'':quick(l)?'Break ended. ':saves?'Saved '+long(done)+' of '+studied(l,rowsFrom(l,stop))+'. ':done>0?'Under a minute of '+studied(l,rowsFrom(l,stop))+' was not saved. ':''
 try{
  const r=S.undo.run('Session started',()=>{
   // The planned part of an unanswered session is certain, so it is saved first.
   if(saves)settle(l,stop)
   const id=S.uid('lv-'),fresh={id,device:me||'',state:'running',startedAt:now,plan,method,origin:o.origin||'',reason:o.reason||'',...(goal&&{goal}),
    plannedSec:plan.reduce((n,x)=>COUNTS.has(x.step)?n+x.sec:n,0),distractions:[],markers:[],segments:[{id:id+'-s1',step:plan[0].step,...refs,start:now,p:0}]}
   S.write(LIVE,fresh)
   if(!only)setPrefs(p=>{p.last={...pick(refs,['subjectId','taskId']),method};delete p.done;delete p.once;if(p.pick?.once)delete p.pick})
   setGoalText(goal)
   sync()
  },{toast:o.toast!==false||!!before,message:before+'Started · '+(only?long(plannedAll({plan}))+' break':task?clip(task.task):subjectName(subject))})
  // A full browser takes the whole start back, and the shared notice says so.
  if(!r.ok)return false
 }catch(error){console.warn('[Study] session not started',error);failed();return false}
 short=null;fault=null;asked='';draft={}
 hapticFeedback('light')
 if(o.go)jump('timer')
 if(o.focus&&!focusMode)openFocus(true)
 if(!only)warnWaiting(task)
 return true
}
// Moves the running session to another task or subject from now on. hold keeps a paused session paused.
function moveTo(refs,o={}){
 const l=live()
 if(!l||!mine(l))return false
 const now=Date.now()
 advance(l,now)
 if(l.state==='ended')return false
 const s=tail(l),x=l.plan[s.p],task=taskOf(refs.taskId),paused=l.state==='paused'
 const next=pick({...refs,subjectId:refs.subjectId||(task?taskSubject(task):s.subjectId),taskId:task?.id,examId:refs.examId??task?.examPlanId},REFS)
 if(o.go)jump('timer')
 if(next.subjectId===s.subjectId&&next.taskId===s.taskId&&['topicId','examId'].every(k=>refs[k]==null||refs[k]===s[k])){
  if(paused&&!o.hold)return resume()
  if(!o.hold)showToast(titleOf(l)+' is already running.','info')
  return false
 }
 const from=titleOf(l),to=nameRefs(next),left=Math.max(1,Math.round((limit(l,s.p)-spent(l,s.p,now))/60)),still=paused&&o.hold
 const message=x.step==='break'?to+' is next. Study resumes on it after the break'+(still?'.':', at '+timeOf(now+Math.max(0,limit(l,s.p)-spent(l,s.p,now))*1000)+'.')
  :'Switched from '+from+' to '+to+'. '+(still?'Still paused.':x.sec?left+' min left in this step.':'The clock keeps counting up.')
 const done=change('Session switched',(l,now)=>{
  const s=tail(l)
  if(l.state==='running'&&now-s.start<BRIEF){
   // A switch within seconds corrects the step that just began.
   for(const k of REFS)delete s[k]
   Object.assign(s,next)
  }else{
   s.end=now
   push(l,still?'pause':x.step,now,s.p,next)
  }
  if(!still)l.state='running'
  if(COUNTS.has(x.step))setPrefs(p=>{p.last={...p.last,taskId:undefined,...pick(next,['subjectId','taskId'])}})
 },{message})
 if(done){hapticFeedback('light');if(o.focus&&!focusMode)openFocus(true);warnWaiting(task)}
 return done
}
function play(id){
 const task=taskOf(id)
 if(!task||task.completed)return false
 const l=live()
 if(l&&l.state!=='ended'&&mine(l)&&!resting(l)){
  if(String(tail(l).taskId)===String(id))return l.state==='paused'?resume():true
  return moveTo({taskId:task.id})
 }
 return start({taskId:task.id,origin:'task:'+task.id})
}
function prepare(o={}){
 const l=live(),going=l&&l.state!=='ended'
 origin=o.origin||''
 draft=going?{...pick(draft,['goal'])}:pick(o,[...REFS,'method','goal'])
 jump('timer')
 render()
 toMain(host)
 if(!going)return
 if(!mine(l))return elsewhere()
 const s=tail(l),task=taskOf(o.taskId),to={subjectId:task?taskSubject(task):o.subjectId,...pick(o,REFS.slice(1))}
 if(!to.subjectId&&!task)return
 if(!quick(l)&&to.subjectId===s.subjectId&&String(o.taskId??'')===String(s.taskId??''))return showToast(titleOf(l)+(l.state==='paused'?' is paused.':' is already running.'),'info',l.state==='paused'?{label:'Resume',fn:resume}:undefined)
 showToast(quick(l)?'You are on a break.':titleOf(l)+(l.state==='paused'?' is paused.':' is running.'),'info',{label:(resting(l)?'Start ':'Switch to ')+clip(nameRefs(to).replaceAll('"',''),32),fn:()=>{start(to);toMain(host)}})
}

// ---------- Running ----------

const pause=()=>change('Session paused',(l,now)=>{
 if(l.state!=='running')return false
 const s=tail(l)
 s.end=now;push(l,'pause',now,s.p);l.state='paused'
})
const resume=()=>change('Session resumed',(l,now)=>{
 if(l.state!=='paused')return false
 const s=tail(l)
 s.end=now;push(l,l.plan[s.p].step,now,s.p);l.state='running'
})
const toggle=()=>live()?.state==='paused'?resume():pause()
function skip(){
 const l=live()
 if(l&&mine(l)&&l.state!=='ended'&&!l.plan[tail(l).p+1])return finish().ok
 const done=change('Step skipped',(l,now)=>{
  const s=tail(l),next=l.plan[s.p+1]
  if(l.state==='ended'||!next)return false
  s.end=now;l.skipped=true
  push(l,l.state==='paused'?'pause':next.step,now,s.p+1)
 },{message:'Step skipped'}),now=live()
 if(done&&now&&onScreen())sayStep(stepWords(now.plan[tail(now).p]))
 return done
}
// A paused session stays paused, so its subject can be corrected first.
function switchTo(refs){
 const l=live()
 if(l&&mine(l)&&l.state!=='ended'&&resting(l))return start({subjectId:'s-other',...refs})===true
 return moveTo(refs,{hold:true})
}
/** @param {number} [minutes] */
function takeBreak(minutes=5){
 minutes=Math.min(60,Math.max(1,Math.round(+minutes)||5))
 const l=live()
 if(l&&!mine(l)){elsewhere();return false}
 if(!l||l.state==='ended')return start({plan:[{step:'break',sec:minutes*60}],method:'break',toast:true,subjectId:'s-other'})
 advance(l,Date.now())
 const s=tail(l),x=l.plan[s.p]
 if(x.step==='break'){showToast('You are already on a break'+(l.state==='running'?', until '+timeOf(Date.now()+Math.max(0,limit(l,s.p)-spent(l,s.p,Date.now()))*1000):'')+'.','info');return false}
 return change('Break started',(l,now)=>{
  const s=tail(l),p=s.p,x=l.plan[p]
  if(x.step==='break')return false
  const used=Math.max(1,Math.round(spent(l,p,now))),rest=x.sec?{step:x.step,sec:Math.max(1,x.sec-used)}:{step:x.step,sec:0,check:x.check}
  l.plan.splice(p,1,{...x,sec:used,cut:true},{step:'break',sec:minutes*60},rest)
  delete l.plan[p].check
  s.end=now;push(l,'break',now,p+1);l.state='running'
 },{message:minutes+' min break started. '+titleOf(l)+' resumes at '+timeOf(Date.now()+minutes*6e4)+'.'})
}
function setLength(minutes){
 let problem=''
 const done=change('Length changed',(l,now)=>{
  if(l.state==='ended')return false
  const p=tail(l).p,x=l.plan[p]
  if(!minutes){x.sec=0;x.check=Math.round(spent(l,p,now))+prefs().checkMin*60;l.method='open';l.plan.length=p+1}
  else{
   if(!(minutes<=600)||minutes*60<=spent(l,p,now)){problem='This step already ran '+long(spent(l,p,now))+'. Choose more.';return false}
   x.sec=Math.round(minutes*60);delete x.check
  }
  l.plannedSec=plannedOf(l)
 },{message:'Length changed'})
 return problem||done
}
function mark(label=''){
 return change('Mark added',(l,now)=>{
  if(l.state==='ended')return false
  l.markers.push({id:l.id+'-m'+(l.markers.reduce((n,m)=>Math.max(n,+m.id.split('-m').pop()||0),0)+1),at:now,...(label&&{label})})
 })
}
// The stored log keeps earlier days. The count covers today.
const lostLog=()=>S.read('distractions_v1',null)?.log||[]
function keepLog(log){
 const today=localDate()
 distractions={...S.read('distractions_v1',{}),date:today,log,count:log.filter(d=>localDate(new Date(d.time))===today).length}
 saveDistractions();updateDistractionDisplay()
}
function distract(reason=''){
 const l=live(),own=l&&mine(l)&&l.state!=='ended'&&!quick(l)?l:null,now=Date.now()
 try{
  S.undo.run('Distraction logged',()=>{
   const row={time:new Date(now).toISOString(),hour:new Date(now).getHours(),id:S.uid('ds-'),reason,...(own&&{sessionId:own.id})}
   keepLog([...lostLog(),row])
   if(own){advance(own,now);own.distractions.push({id:row.id,time:row.time,reason});save(own)}
  },{message:'Distraction logged'})
 }catch{failed()}
 if(distractions.count===5)showToast('5 distractions today. A shorter session may help.','info')
}
// Logged rows and the session keep the same reason.
function editDistraction(id,fn){
 const log=lostLog(),apply=list=>{const i=list.findIndex(d=>d.id===id);if(i<0)return false;if(fn)fn(list[i]);else list.splice(i,1);return true}
 if(apply(log))keepLog(log)
 const l=live()
 if(l&&apply(l.distractions))save(l)
 const rows=S.read(LEDGER,[]),row=rows.find(r=>r.distractions?.some(d=>d.id===id))
 if(row&&apply(row.distractions))S.write(LEDGER,rows)
}
const undistract=id=>{
 const d=findDistraction(id)
 S.undo.run('Distraction'+(d?.reason?' "'+clip(d.reason,40)+'"':'')+(d?' at '+timeOf(new Date(d.time).getTime()):'')+' removed. Your study time stays the same.',()=>editDistraction(id))
 render()
}
const findDistraction=id=>lostLog().find(d=>d.id===id)||live()?.distractions.find(d=>d.id===id)||S.read(LEDGER,[]).flatMap(r=>r.distractions||[]).find(d=>d.id===id)
ui.editable('distraction',{reason:{label:'Distraction',get:id=>findDistraction(id)?.reason||'',set:(id,v)=>{editDistraction(id,d=>{d.reason=v});render()}}})
ui.editable('lap',{label:{label:'Mark',get:id=>live()?.markers.find(m=>m.id===id)?.label||'',set:(id,v)=>{const l=live(),m=l?.markers.find(m=>m.id===id);if(m){m.label=v;save(l)}}}})
// The boundary between two segments moves. The first start is locked.
const edgeAt=(id,v)=>{
 const l=live(),i=l?l.segments.findIndex(s=>s.id===id):-1
 if(i<1||!/^\d\d:\d\d$/.test(v))return null
 const s=l.segments[i],from=l.segments[i-1].start,to=s.end??Date.now(),d=new Date(from)
 d.setHours(+v.slice(0,2),+v.slice(3),0,0)
 let t=d.getTime()
 if(t<from-6e4)t+=864e5
 t=Math.max(from,t)
 return t<=to?{l,i,t}:null
}
ui.editable('edge',{start:{label:'Start time',type:'time',required:true,get:id=>{const s=live()?.segments.find(s=>s.id===id);return s?hhmm(s.start):''},
 validate:(v,id)=>edgeAt(id,v)?'':'Use a time inside the steps around it',
 set:(id,v)=>{const e=edgeAt(id,v);if(!e)return;e.l.segments[e.i-1].end=e.t;e.l.segments[e.i].start=e.t;save(e.l)}}})
/** @param {string} text */
function setGoalText(text){
 if((sessionGoal||'')===text)return
 sessionGoal=text
 localStorage.setItem('sessionGoal',text)
 updateSessionGoalDisplay()
}
function setGoal(text){
 if(live())change('Goal changed',l=>{if(text)l.goal=text;else delete l.goal;setGoalText(text)})
 else draft.goal=text
}

// ---------- Finishing ----------

// One row per subject and task pair. Study across midnight becomes a row for each day.
function rowsFrom(l,at){
 const groups=new Map()
 for(const s of l.segments){
  const stop=Math.min(s.end??at,at)
  if(!COUNTS.has(s.step))continue
  for(let a=s.start;a<stop;){
   const midnight=new Date(a);midnight.setHours(24,0,0,0)
   const b=Math.min(stop,midnight.getTime()),key=[localDate(new Date(a)),s.subjectId,s.taskId??''].join('|')
   if(!groups.has(key))groups.set(key,{...pick(s,REFS),segments:[],midnight:midnight.getTime()})
   const g=groups.get(key)
   for(const k of REFS)g[k]??=s[k]
   g.segments.push({id:s.id,step:s.step,start:a,end:b})
   a=b
  }
 }
 const list=[...groups.values()].map(g=>({...g,ms:g.segments.reduce((n,s)=>n+s.end-s.start,0)}))
 // A stretch of a few seconds joins the row beside it, so a quick correction leaves no empty row and no time is lost.
 for(let g;list.length>1&&(g=list.find(g=>g.ms<BRIEF));){
  const i=list.indexOf(g),to=list[i-1]?.midnight===g.midnight?i-1:list[i+1]?.midnight===g.midnight?i+1:i?i-1:1,into=list[to]
  into.ms+=g.ms;into.segments=[...into.segments,...g.segments].sort((a,b)=>a.start-b.start)
  list.splice(i,1)
 }
 if(list[0]?.ms<500)list.length=0
 const total=list.reduce((n,g)=>n+g.ms,0),plan=plannedOf(l)
 const own=(items,when,g,last)=>items.filter(x=>{
  const hit=list.find(y=>y.segments.some(s=>s.start<=when(x)&&when(x)<=s.end))
  return hit?hit===g:last
 })
 return list.map((g,i)=>{
  const{segments,midnight,ms,...refs}=g,durationSec=Math.max(1,Math.round(ms/1000)),last=i===list.length-1
  // A row that ends exactly at midnight would count for the next day.
  const start=Math.min(segments[0].start,midnight-1-durationSec*1000)
  const marks=own(l.markers||[],m=>m.at,g,last),lost=own(l.distractions||[],d=>new Date(d.time).getTime(),g,last)
  return{id:l.id+'-'+(i+1),groupId:l.id,...refs,start,durationSec,source:refs.taskId!=null?'task':'focus',segments,
   ...(plan&&{plannedSec:Math.round(plan*ms/total)}),...(marks.length&&{markers:marks}),...(lost.length&&{distractions:lost})}
 })
}
// Names everything a session was spent on.
const studied=(l,rows)=>[...new Set(rows.map(nameRefs))].join(' and ')||titleOf(l)
function settle(l,at){
 const rows=rowsFrom(l,at),known=new Set(S.read(LEDGER,[]).map(r=>r.id)),ids=[]
 for(const row of rows){
  const saved=S.sessions.add(row)
  if(!saved)continue
  ids.push(saved.id)
  if(known.has(saved.id))continue
  timerHistory.push({sid:saved.id,subject:saved.subject,task:taskOf(row.taskId)?.task||'Focus session',duration:row.durationSec,timestamp:localDate(new Date(at))+'T'+new Date(at).toTimeString().slice(0,8)})
 }
 if(rows.some(r=>!known.has(r.id))){
  saveTimerHistory();renderTimerHistory();recordStudyHour()
  const whole=l.state==='ended'&&!l.skipped&&!l.plan.some(x=>x.cut||!x.sec)&&at>=tail(l).end
  const log=S.read('lobdellSessions_v1',[])
  S.write('lobdellSessions_v1',[...log,{id:l.id,date:localDate(new Date(at)),timestamp:at,subject:codeOf(rows[0].subjectId),duration:rows.reduce((n,r)=>n+r.durationSec,0),completed:whole,...(!plannedOf(l)&&{open:true})}].slice(-500))
  if(whole){const old=S.read(OLD,{}),today=new Date().toDateString();S.write(OLD,{...old,date:today,sessionsToday:(old.date===today?+old.sessionsToday||0:0)+1})}
 }
 localStorage.removeItem(LIVE)
 return ids
}
/** @type {{l:any,at:number}|null} */
let short=null
/** @type {{id:string,at:number}|null} */
let fault=null
/** @param {any} [o] */
function finish({at,keep=false}={}){
 const l=short&&keep?short.l:live()
 if(!l)return{ok:false,saved:false,ids:[]}
 if(!mine(l)){elsewhere();return{ok:false,saved:false,ids:[]}}
 const now=Date.now()
 if(short&&keep)at=short.at
 else{
  advance(l,now)
  if(l.state!=='ended'&&tail(l).end==null)tail(l).end=now
  at??=fault?.id===l.id?fault.at:tail(l).end
  if(l.state==='ended'&&at>tail(l).end){
   const from=tail(l).end
   l.plan.push({step:'study',sec:0,cut:true});push(l,'study',from,l.plan.length-1);tail(l).end=at
  }
 }
 const rows=rowsFrom(l,at),total=rows.reduce((n,r)=>n+r.durationSec,0),only=quick(l),hush=only?'':soundEnds()
 try{
  if(total<60&&!keep){
   const r=S.undo.run(only?'Break ended':'Session ended',()=>{localStorage.removeItem(LIVE);sync()},{message:only?'Break over':'Under a minute of '+studied(l,rows)+', so nothing was saved'+hush})
   if(!r.ok)throw new Error(r.problem)
   short=only||!total?null:{l,at};fault=null
   if(!only)silence()
   render()
   toMain(focusMode?scene:document.body.dataset.activeSub==='timer'?host:null)
   return{ok:true,saved:false,ids:[],undo:r.undo}
  }
  const r=S.undo.run('Session finished',()=>{
   const ids=settle(l,at)
   setPrefs(p=>{p.done=l.id})
   setGoalText('')
   sync()
   return ids
  },{message:'Saved '+long(total)+' · '+[...new Set(rows.map(r=>subjectName(r.subjectId)))].join(', ')+hush})
  if(!r.ok)throw new Error(r.problem)
  short=null;fault=null
  silence()
  hapticFeedback('success')
  try{renderStreakHeatmap();renderMilestones();updatePomodoroStats();updateWeeklyGoalsDisplay();renderTodos();v8Render()}catch{}
  render()
  focusDone()
  return{ok:true,saved:true,ids:r.result,undo:r.undo}
 }catch(error){
  console.warn('[Study] finish not saved',error)
  fault={id:l.id,at}
  sync();render()
  showToast('Not saved. The session is still here. Try again.','error')
  return{ok:false,saved:false,ids:[]}
 }
}
const cancel=(reset=false)=>{
 const l=live()
 if(!l)return false
 if(!mine(l)){elsewhere();return false}
 const only=quick(l),laps=l.markers.length,at=tail(l).end??Date.now(),time=long(counted(l,at)),of=studied(l,rowsFrom(l,at)),hush=only?'':soundEnds()
 const done=S.undo.run(only?'Break ended':reset?'Stopwatch reset':'Session discarded',()=>{localStorage.removeItem(LIVE);sync()},
  {message:only?'Break ended':(reset?'Stopwatch reset. ':'')+time+' of '+of+(laps?' and '+ui.plural(laps,isOpen(l)?'lap':'mark'):'')+' discarded. Nothing was saved'+hush}).ok
 if(done&&!only)silence()
 return done
}
// Reset clears the time and the laps, and leaves the stopwatch ready at zero.
const reset=()=>{const done=cancel(true);if(done){draft.method='open';render()}return done}
// The cycle log keeps every run. A run whose session was removed no longer counts, and an open-ended session has no cycle.
/** @param {StudySessionFilter} [filter] @returns {any[]} */
function cycles(filter={}){
 const id=r=>r.groupId||r.id,rows=S.read(LEDGER,[]),kept=new Set(S.sessions.list(filter).map(id)),known=new Set(rows.map(id)),{from,to,subject,subjectId}=filter,code=subject||subjectId&&codeOf(subjectId)
 // Older entries carry no mark for an open-ended session. Its rows have no planned time.
 const planned=new Set(rows.filter(r=>r.plannedSec).map(id)),loose=new Set(rows.filter(r=>r.segments&&!planned.has(id(r))).map(id))
 return S.read('lobdellSessions_v1',[]).filter(x=>{
  if(!x||x.open||loose.has(x.id))return false
  if(kept.has(x.id))return true
  // Cycles from before the ledger have no session to look up.
  if(known.has(x.id))return false
  const day=localDate(new Date(x.timestamp))
  return(!from||day>=from)&&(!to||day<=to)&&(!code||x.subject===code)
 })
}
const keep=()=>change('Session kept going',(l,now)=>{
 if(l.state!=='ended')return false
 const s=tail(l),from=s.end,p=s.p
 let at=p
 if(l.plan[p].sec){l.plan.push({step:'study',sec:0});at=l.plan.length-1}
 push(l,'study',from,at)
 l.plan[at].check=Math.round(spent(l,at,now))+prefs().checkMin*60
 l.confirmedUntil=now;l.state='running'
},{message:'Counted up to now, and still running'})

// The finished session stays in the strip until the next one starts.
const doneRows=()=>{
 const id=prefs().done
 return id&&!live()?S.read(LEDGER,[]).filter(r=>r.groupId===id&&!r.removed&&S.sessions.day(r)>=P.addDays(localDate(),-1)):[]
}
function correctDone(fields,label,rows=doneRows()){
 return S.undo.run(label,()=>{
  for(const r of rows)S.sessions.correct(r.id,fields,{toast:false})
  if('rating'in fields||'note'in fields)feedRatings(rows)
 },{toast:false})
}
function feedRatings(rows){
 const first=rows[0],log=S.read('lobdellSessions_v1',[]),old=S.read('sessionRatings_v1',[]),fresh=rows.map(r=>S.sessions.get(r.id)).filter(Boolean)
 const rating=fresh[0]?.rating||0,note=fresh.map(r=>r.note).find(Boolean)||''
 const hit=log.find(x=>x.id===first.groupId)
 if(hit){hit.rating=rating;S.write('lobdellSessions_v1',log)}
 const row={id:first.groupId,subject:first.subject,duration:rows.reduce((n,r)=>n+r.durationSec,0),rating,note,timestamp:localDate()+'T'+new Date().toTimeString().slice(0,8)}
 S.write('sessionRatings_v1',[...old.filter(x=>x.id!==row.id),row].slice(-100))
 try{updatePomodoroStats()}catch{}
}
const topicOf=rows=>{
 const row=rows.find(r=>r.topicId!=null)
 for(const exam of row?exams:[]){const topic=(exam.topics||[]).find(t=>String(t.id)===String(row.topicId));if(topic)return{exam,topic}}
 return null
}

// ---------- Older timers ----------

// A timer saved by the older version becomes one live session. Seconds it already saved are not counted again.
function convert(){
 if(S.read(LIVE,null))return
 const lob=S.read(OLD,null),act=S.read('activeTimer',null),now=Date.now()
 const cycle=lob?.isRunning&&!lob.live&&[1,2,3].includes(lob.currentStep)&&Number.isFinite(lob.timeRemaining)?lob:null
 const task=act&&!act.live&&act.todoId!=null?todos.find(t=>t.id===act.todoId&&!t.completed)||null:null
 if(!cycle&&!task){if(act&&!act.live)localStorage.removeItem('activeTimer');return}
 const steps=['study','process','break'],defaults=[1800,720,300]
 const good=cycle&&Array.isArray(cycle.durations)&&cycle.durations.length===3&&cycle.durations.every(x=>Number.isFinite(x)&&x>=0&&x<=10800)
 const cur=cycle?cycle.currentStep-1:0,total=cycle?Math.max(1,+cycle.totalTime||defaults[cur]):0
 const id='lv-old-'+Math.round(+(act?.startTimestamp||cycle?.deadline||cycle?.stepStartTimestamp||cycle?.timeRemaining||1)).toString(36)
 // A paused timer has no stop time. The day it was saved is known.
 const saved=lob?.date?new Date(lob.date):new Date(now)
 saved.setHours(23,59,59,0)
 const rest=Math.min(now,Number.isFinite(saved.getTime())?saved.getTime():now)
 /** @type {any[]} */
 const plan=cycle?steps.map((step,i)=>({step,sec:i===cur?total:(good?cycle.durations:defaults)[i],at:i})).filter(x=>x.sec).map(({at,...x})=>at<cur?{...x,done:x.sec}:x):[]
 const p=cycle?steps.slice(0,cur).filter((_,i)=>(good?cycle.durations:defaults)[i]).length:0
 const deadline=cycle&&!cycle.isPaused?(Number.isFinite(cycle.deadline)?cycle.deadline:cycle.stepStartTimestamp?+cycle.stepStartTimestamp+total*1000:now+cycle.timeRemaining*1000):0
 const elapsed=cycle?Math.max(0,total-cycle.timeRemaining):0
 const refs=task?pick({subjectId:taskSubject(task),taskId:task.id,examId:task.examPlanId},REFS):{subjectId:S.subjects.byCode(cycle.subject||'')?.id||'s-other'}
 /** @type {any[]} */
 const parts=[]
 let state='running'
 if(!task){
  const logged=Number.isFinite(cycle.logged)?Math.max(0,Math.min(cycle.logged,total)):0
  if(plan[p])plan[p].done=logged
  if(cycle.isPaused){state='paused';parts.push([steps[cur],rest-Math.max(0,elapsed-logged)*1000,rest,p],['pause',rest,null,p])}
  else parts.push([steps[cur],deadline-(total-logged)*1000,null,p])
 }else{
  const held=Math.max(0,+task.accumulatedSeconds||0),from=act.isPaused?null:Math.min(now,+act.startTimestamp||now)
  if(!cycle)plan.push({step:'study',sec:0,check:held+checkFor(task)})
  // Time from before this step counts, and leaves the countdown where it was.
  const early=cycle?-1:0
  if(from==null){
   state='paused'
   if(held)parts.push(['study',rest-held*1000,rest,early])
   parts.push(['pause',rest,null,p])
   if(cycle)plan[p].done=elapsed
  }else{
   if(held)parts.push(['study',from-held*1000,from,early])
   const begun=deadline-total*1000,split=!cycle?from:deadline?Math.max(from,Math.min(now,begun)):now
   if(split>from)parts.push(['study',from,split,early])
   if(cycle)plan[p].done=deadline?Math.max(0,(split-begun)/1000):elapsed
   parts.push([cycle?steps[cur]:'study',split,null,p])
  }
 }
 const l={id,device:me||'',state,startedAt:Math.round(parts[0][1]),plan,method:cycle?'plan':'open',origin:task?'task:'+task.id:'',reason:'',plannedSec:0,distractions:[],markers:[],
  segments:parts.map(([step,start,end,at],i)=>({id:id+'-s'+(i+1),step,...refs,start:Math.round(start),...(end!=null&&{end:Math.round(end)}),p:at}))}
 l.plannedSec=plannedOf(l)
 S.write(LIVE,l)
 if(task){task.accumulatedSeconds=0;task.lastStartTime=null;saveTodosState()}
}

// ---------- What older code reads ----------

// The page loads its tasks after this script runs. Nothing is converted or written before that.
let booted=false,syncing=false
function boot(){booted=true;convert();sync();render()}
function sync(){
 if(!booted||syncing)return
 syncing=true
 try{project()}catch(error){console.warn('[Study] older timer fields not updated',error)}finally{syncing=false}
 arm();wake()
}
const usualSteps=()=>{const n=defaultMethod().split('/').map(Number);return defaultMethod()==='open'?[1800,0,0]:[n[0]*60,(n[1]||0)*60,(n[2]||0)*60]}
function project(){
 const found=live(),l=found&&mine(found)?found:null,stored=S.read(OLD,{})||{}
 usualSteps().forEach((sec,i)=>{LOBDELL_STEPS[i+1].duration=sec})
 lobdellState.sessionsToday=stored.date===new Date().toDateString()?Math.max(0,+stored.sessionsToday||0):0
 if(!l){
  const first=LOBDELL_STEPS[1].duration
  Object.assign(lobdellState,{isRunning:false,isPaused:false,currentStep:1,timeRemaining:first,totalTime:first,stepStartTimestamp:null,deadline:null,linkedTodoId:null,logged:0})
  activeTimerId=null;isPaused=false
  if(stored.live)S.write(OLD,{sessionsToday:lobdellState.sessionsToday,date:stored.date,isRunning:false,isPaused:false,currentStep:1,timeRemaining:first,totalTime:first,stepStartTimestamp:null,deadline:null,durations:stored.durations,subject:stored.subject,linkedTodoId:null,logged:0})
  if(S.read('activeTimer',null)?.live)localStorage.removeItem('activeTimer')
 }else{
  const s=tail(l),x=l.plan[s.p],step={study:1,process:2,break:3}[x.step],full=Math.round(limit(l,s.p)),before=spent(l,s.p,s.start),halted=l.state!=='running'
  const sum=name=>Math.round(l.plan.reduce((n,y,i)=>y.step===name?n+limit(l,i):n,0)),task=taskOf(s.taskId)
  const row={isRunning:true,isPaused:halted,currentStep:step,timeRemaining:Math.max(0,Math.ceil(full-before)),totalTime:full,stepStartTimestamp:halted?null:s.start,
   deadline:halted?null:Math.round(s.start+(full-before)*1000),durations:[sum('study'),sum('process'),sum('break')],subject:codeOf(s.subjectId),linkedTodoId:task?.id??null,logged:0}
  Object.assign(lobdellState,row)
  if(!halted)lobdellState.timeRemaining=Math.max(0,Math.ceil(full-spent(l,s.p,Date.now())))
  S.write(OLD,{sessionsToday:lobdellState.sessionsToday,date:stored.date||new Date(l.startedAt).toDateString(),...row,live:l.id})
  activeTimerId=task?task.id:null;isPaused=!!task&&halted
  if(task)S.write('activeTimer',{todoId:task.id,startTimestamp:halted?null:s.start,isPaused:halted,live:l.id})
  else if(localStorage.getItem('activeTimer'))localStorage.removeItem('activeTimer')
 }
 const chip=byId('currentTaskStatus')
 if(chip)chip.textContent=!l?'NOT WORKING':subjectName(tail(l).subjectId)
 mirror(found)
}
// The masthead watches these hidden elements.
function mirror(l=live()){
 const v=l?view(l):null,put=(id,text)=>{const el=byId(id);if(el&&el.textContent!==text)el.textContent=text}
 put('lobdellTimerCircular',v?v.clock:clockText(LOBDELL_STEPS[1].duration))
 put('lobdellStatus',v?v.status:'Ready to focus')
 put('lobdellSessionCount',String(lobdellState.sessionsToday))
}

// ---------- Clock, sound and screen ----------

let alarm=0,clockWorker=null
try{
 // A worker keeps the step end on time while the tab is in the background.
 clockWorker=new Worker(URL.createObjectURL(new Blob(['let t;onmessage=e=>{clearTimeout(t);if(e.data>=0)t=setTimeout(()=>postMessage(0),e.data)}'],{type:'text/javascript'})))
 clockWorker.onmessage=()=>tick()
}catch{}
function arm(){
 clearTimeout(alarm);clockWorker?.postMessage(-1)
 const l=live()
 if(!l||l.state!=='running'||!mine(l))return
 const s=tail(l),wait=Math.max(0,Math.min(2e9,s.start+(limit(l,s.p)-spent(l,s.p,s.start))*1000-Date.now()+30))
 if(clockWorker)clockWorker.postMessage(wait)
 else alarm=window.setTimeout(tick,wait)
}
let ready=false
function tick(){
 const l=live()
 if(l&&ready&&booted&&mine(l)&&l.state==='running'){
  const moved=advance(l,Date.now())
  if(moved){
   const was=localStorage.getItem(LIVE)
   try{save(l)}catch{return}
   aged.set(localStorage.getItem(LIVE),was)
   signal(l,moved)
  }
 }
 paint()
 ask()
}
function signal(l,moved){
 const fresh=Date.now()-moved.at<9e4
 if(!moved.to&&!counted(l,moved.at)){
  localStorage.removeItem(LIVE);sync()
  const v=chosen()
  showToast('Break over. Next: '+nameRefs(v)+', '+methodTitle(v.method)+'.','info',{label:'Start',fn:()=>{begin({toast:true});if(onScreen())toMain(focusMode?scene:host)}})
 }
 const text=moved.to?NAMES[moved.from]+' done. '+NAMES[moved.to]+' next':quick(l)?'Break over':l.plan[tail(l).p]?.sec?'Session complete':'Still studying?'
 render()
 if(!fresh)return
 try{playTimerSound()}catch{}
 hapticFeedback('success')
 if('Notification'in window&&Notification.permission==='granted')try{new Notification(text,{body:quick(l)?'Ready when you are':plainTitle(l),tag:l.id})}catch{}
 if(!onScreen()){if(moved.to)showToast(text,'info')}
 else if(moved.to||!quick(l))sayStep(moved.to?stepWords(l.plan[tail(l).p]):text)
}
// Screen readers hear the step that begins. Focus hides the page behind it, so the message speaks from Focus.
const stepWords=x=>NAMES[x.step]+(x.sec?x.sec<60?', under a minute':', '+ui.plural(Math.round(x.sec/60),'minute'):', counting up')
function sayStep(text){
 ui.say(text)
 const voice=focusMode&&document.querySelector('body > .st-say')
 if(voice&&!document.querySelector('dialog[open]'))scene?.append(voice)
}
const onScreen=()=>focusMode||document.body.dataset.activeSub==='timer'

// One question per planned end. A phone gets a sheet, and other pages get a notice.
let asked='',sheet=null
function ask(){
 const l=live()
 if(!l||l.state!=='ended'||!mine(l)){if(sheet){const s=sheet;sheet=null;s.close()}return}
 const end=tail(l).end,key=l.id+end
 if(asked===key||document.hidden)return
 asked=key
 if(innerWidth<761&&Date.now()-end>=6e4){
  sheet=ui.sheet({title:'When did you stop?',onClose:()=>{sheet=null},content:body=>{body.className+=' f04';body.innerHTML=question(l,'sheet')}})
  sheet.body.querySelector('[data-f04-do]')?.focus()
 }else if(!onScreen())showToast(endText(l),'info',{label:'End at '+timeOf(end),fn:()=>finish({at:end})})
 else focusOn(focusMode?scene:host,'[data-f04-do^="end"]')
}
let lock=null
async function wake(){
 if(!('wakeLock'in navigator))return
 const l=live(),want=!!l&&l.state==='running'&&mine(l)&&prefs().wake&&!document.hidden
 try{
  if(want&&!lock){
   lock='asked'
   const held=await navigator.wakeLock.request('screen')
   lock=held
   held.addEventListener('release',()=>{if(lock===held)lock=null})
   if(live()?.state!=='running')wake()
  }else if(!want&&lock&&lock!=='asked'){const held=lock;lock=null;await held.release()}
 }catch{lock=null}
}
let ambient=''
function playAmbient(type){
 const was=ambient
 if(ambientPlaying)stopAmbientSound()
 if(type)toggleAmbientSound(type)
 ambient=ambientPlaying?type:''
 if(type&&!ambient)showToast('Sound is not available in this browser.','error')
 else if(ambient||was)showToast(ambient?SOUNDS[ambient]+' on':'Sound off','info')
 render();showSound()
}
// Background sound stops with the session, and the message says so.
const soundEnds=()=>ambientPlaying&&ambient?'. '+SOUNDS[ambient]+' off':''
const silence=()=>{if(ambientPlaying)stopAmbientSound();ambient='';showSound()}
// Away from the Timer, the masthead names the sound and stops it.
const soundChip=document.createElement('button')
soundChip.type='button';soundChip.id='f04Sound';soundChip.hidden=true
soundChip.onclick=()=>{playAmbient('');const to=[byId('liveFocus'),document.querySelector('#mast .brand')].find(x=>x?.getClientRects().length);if(to instanceof HTMLElement)to.focus({preventScroll:true})}
byId('utilities')?.prepend(soundChip)
function showSound(){
 soundChip.hidden=!ambient||document.body.dataset.activeSub==='timer'
 if(soundChip.hidden)return
 soundChip.innerHTML=icon('audio-lines')+'<span>'+SOUNDS[ambient]+'</span><b>Stop</b>'+icon('x')
 soundChip.setAttribute('aria-label','Stop '+SOUNDS[ambient].toLowerCase());soundChip.title=SOUNDS[ambient]+' is playing. Stop'
}

// ---------- Suggestions ----------

/** @type {any} */
let draft={}
let origin='',memo={key:'',rows:[]}
function startable(){
 const key=S.version()+'|'+origin+'|'+Math.floor(Date.now()/6e4)
 if(memo.key!==key){let rows=[];try{rows=S.recommend({limit:8,for:'focus',origin})}catch(error){console.warn('[Study] suggestions left out',error)}memo={key,rows}}
 return memo.rows.filter(r=>r.start)
}
// What the strip shows, and where it came from.
function chosen(){
 const p=prefs(),rules=p.rules,off=!Object.values(rules).some(Boolean),rows=startable(),picked=origin&&rows.find(r=>r.key===origin)
 const row=picked||rows.find(r=>r.kind==='block'?rules.block:rules.recommend),last=p.last
 /** @type {any} */
 let v={subjectId:'s-other',source:'none',text:''}
 if(row)v={...pick(row.start,REFS),source:picked?'origin':row.kind==='block'?'block':'recommend',key:row.key,title:row.title,text:picked?'Opened from '+(S.records[row.kind]?.label||row.kind).toLowerCase():row.reasons[0]?.text||'Suggested'}
 else if(last.subjectId&&S.subjects.get(last.subjectId)&&!S.subjects.get(last.subjectId).archived){const t=taskOf(last.taskId);v={subjectId:last.subjectId,...(t&&!t.completed&&{taskId:t.id}),source:'last',text:'Last used'}}
 else{const first=S.subjects.list()[0];if(first)v={subjectId:first.id,source:'none',text:''}}
 // A finished task that is linked to the block is not offered again.
 if(v.taskId!=null){const t=taskOf(v.taskId);if(!t||t.completed||t.archived)delete v.taskId}
 if(draft.subjectId)v={...pick(draft,REFS),source:'you',text:''}
 v.method=typedMethod()||draft.method||pickedMethod()||(off&&validMethod(last.method)?last.method:defaultMethod())
 return v
}
const usualLength=subjectId=>{
 const groups=new Map()
 for(const r of /** @type {any[]} */(S.sessions.list({subjectId}))){if(!['focus','task'].includes(r.source))continue;const k=r.groupId||r.id;groups.set(k,(groups.get(k)||0)+r.durationSec)}
 const list=[...groups.values()].slice(0,15).sort((a,b)=>a-b)
 return list.length<5?0:Math.min(180,Math.max(5,Math.round((list[Math.floor((list.length-1)/2)]+list[Math.ceil((list.length-1)/2)])/600)*5))
}
function lengthChips(v){
 const out=[],rules=prefs().rules,now=new Date(),task=taskOf(v.taskId),first=v.method==='open'?prefs().checkMin:+v.method.split('/')[0]
 if(rules.fit){
  const next=P.next(now),room=next?next.start-now.getHours()*60-now.getMinutes():0
  if(next&&room>=5&&room<first)out.push([String(room),room+' min before '+(next.title||next.activity||'the next block')])
 }
 if(task&&+task.estimatedMinutes>0){const n=Math.min(180,P.left(task));out.push([String(n),'Estimate leaves '+n+' min'])}
 if(rules.usual){const n=usualLength(v.subjectId);if(n)out.push([String(n),'Your usual '+n+' min'])}
 return out.filter(([m])=>m!==v.method)
}

// ---------- Markup ----------

const act=(name,label,o={})=>K.button(label,{...o,attrs:{'data-f04-do':name,...o.attrs}})
const subjectSelect=(id,name,label='Subject')=>'<select class="fx-input" data-f04="'+name+'" aria-label="'+label+'">'+ui.subjectOptions(codeOf(id)).replace('>Other</option>','>Free study</option>')+'</select>'
function taskSelect(taskId,subjectId,name){
 const open=todos.filter(t=>!t.archived&&(!t.completed||String(t.id)===String(taskId))),near=open.filter(t=>taskSubject(t)===subjectId),far=open.filter(t=>!near.includes(t))
 const option=t=>{const first=P.waitsFor(t);return'<option value="'+esc(t.id)+'"'+(String(t.id)===String(taskId)?' selected':'')+'>'+esc((t.task||t.subject||'Task')+(first?' (waits for '+clip(first.task,40)+')':''))+'</option>'}
 return'<select class="fx-input" data-f04="'+name+'" aria-label="Task"><option value="">No task</option>'+near.map(option).join('')+(far.length?'<optgroup label="Other subjects">'+far.map(option).join('')+'</optgroup>':'')+'</select>'
}
const methodHtml=m=>{
 const usual=defaultMethod()
 return'<p class="f04-method"><strong data-f04-out="method">'+esc(methodLine(m))+'</strong><span data-f04-usual'+(m===usual?'':' hidden')+'>Your default</span>'+act('resetmethod','Reset to default',{kind:'quiet',small:true,attrs:{hidden:m===usual,'aria-label':'Reset to default, '+methodTitle(usual)}})+'</p>'
}
const customFields=()=>{const saved=(customMethod()||SUGGESTED).split('/'),typed=prefs().custom;return Array.isArray(typed)?saved.map((x,i)=>typed[i]??x):saved}
function customHtml(where){
 const fields=customFields(),fresh=fields.join('/')===SUGGESTED
 return'<div class="f04-custom" role="group" aria-label="Custom steps">'+['Study','Process','Break'].map((name,i)=>'<label>'+name+'<input class="fx-input" data-f04="custom'+i+'" type="number" min="'+(i?0:1)+'" max="'+(i?60:180)+'" inputmode="numeric" aria-describedby="f04-range-'+where+'" value="'+esc(fields[i])+'"></label>').join('')+act('custom','Start these steps')+
  act('resetcustom','Reset to '+SUGGESTED,{kind:'quiet',attrs:{hidden:fresh}})+'</div><p class="fx-note" id="f04-range-'+where+'">'+(customMethod()?'Your last custom steps.':SUGGESTED+' is only a suggestion to start from.')+' Study takes 1 to 180 min. Process and break take 0 to 60 min each.</p><p class="st-error" role="alert" data-f04-error></p>'
}
const restHtml=()=>'<div class="f04-rest" role="group" aria-label="Take a break"><span>Take a break</span>'+RESTS.map(n=>act('rest:'+n,n+' min',{small:true,attrs:{'aria-label':'Take a '+n+' min break'}})).join('')+'</div>'
const extraHtml=()=>'<div class="f04-extra">'+goalField(null)+sounds()+'</div>'+restHtml()
function strip(where){
 const v=chosen(),usual=defaultMethod(),chips=lengthChips(v),topic=v.topicId!=null?topicOf([v]):null,own=customMethod(),waits=P.waitsFor(taskOf(v.taskId))
 const items=[...new Set([usual,'30/12/5','15','25','50',own,'open'].filter(Boolean))],odd=!items.includes(v.method)&&v.method.includes('/')
 if(odd)items.unshift(v.method)
 const typed=draft.typed||(/^\d+$/.test(v.method)&&!items.includes(v.method)?v.method:'')
 return'<div class="f04-strip" data-state="ready">'+
  '<div class="f04-what">'+subjectSelect(v.subjectId,'subject')+taskSelect(v.taskId,v.subjectId,'task')+act('begin','Start',{kind:'primary large',iconName:'play',attrs:{'aria-label':beginLabel(v)}})+'</div>'+
  (waits?'<p class="fx-note">Waits for "'+esc(clip(waits.task))+'". You can still start it.</p>':'')+methodHtml(v.method)+
  '<div class="f04-length"><div class="fx-seg" role="group" aria-label="Length">'+items.map(m=>'<button type="button" data-f04-do="method:'+m+'" aria-pressed="'+(m===v.method)+'"'+(m.includes('/')?' aria-label="'+esc(methodTitle(m))+'"':'')+'>'+esc(m.includes('/')||m==='open'?methodName(m):m)+'</button>').join('')+'</div>'+
  '<label class="f04-minutes"><input class="fx-input" data-f04="minutes" type="number" min="1" max="180" inputmode="numeric" placeholder="Other" aria-label="Minutes" aria-describedby="f04-long-'+where+'" value="'+esc(typed)+'"'+(typed?' data-on':'')+(draft.bad?' aria-invalid="true"':'')+'><span>min</span></label></div><p class="st-error" role="alert" id="f04-long-'+where+'" data-f04-long>'+esc(draft.bad||'')+'</p>'+
  (topic?'<p class="fx-note">Topic · '+esc(topic.topic.name)+'</p>':'')+
  (v.text||chips.length?'<div class="f04-chips">'+(v.text?'<button type="button" class="fx-chip auto" data-f04-do="why" aria-haspopup="dialog">'+esc(v.text)+'</button>'+(v.key?act('notthis','Not this',{kind:'quiet',small:true}):''):'')+
   chips.map(([m,text])=>'<button type="button" class="fx-chip auto" data-f04-do="once:'+m+'">'+esc(text)+'</button>').join('')+'</div>':'')+
  '<details data-key="f04-more"><summary>More methods</summary><div class="f04-more"><div class="f04-methods">'+METHODS.map(([m,name,,parts])=>'<button type="button" data-f04-do="method:'+m+'" aria-pressed="'+(m===v.method)+'"><b>'+esc(name+' '+methodName(m))+'</b><span>'+esc(minutesOf(m)+' min: '+parts)+'</span></button>').join('')+
   ['45','60','90'].map(m=>'<button type="button" data-f04-do="method:'+m+'" aria-pressed="'+(m===v.method)+'"><b>'+m+' min</b><span>One stretch</span></button>').join('')+
   '<button type="button" data-f04-do="method:open" aria-pressed="'+(v.method==='open')+'"><b>Open-ended</b><span>Counts up like a stopwatch</span></button></div>'+
   '<h4>Custom steps</h4>'+customHtml(where)+
   (v.method!==usual?'<p>'+act('default:'+v.method,'Make '+methodTitle(v.method)+' my default',{kind:'quiet',small:true})+'</p>':'<p class="fx-note">'+esc(methodTitle(usual))+' is your default.</p>')+'</div></details></div>'
}
const beginLabel=v=>'Start '+methodTitle(v.method)+' on '+subjectName(v.subjectId)

// Everything the clock face shows, worked out from the timestamps.
function view(l,now=Date.now()){
 const copy=l.state==='running'?structuredClone(l):l
 if(l.state==='running')advance(copy,now)
 const s=tail(copy),p=s.p,x=copy.plan[p],full=limit(copy,p),used=spent(copy,p,now),ended=copy.state==='ended',done=fault&&fault.id===l.id?counted(copy,fault.at):counted(copy,now)
 const open=!x.sec,over=ended?(now-s.end)/1000:0
 const parts=[],sum=copy.plan.reduce((n,y,i)=>n+(i<p?spent(copy,i,now):i===p?Math.max(full,used):limit(copy,i)),0),whole=Math.max(1,sum+over)
 let at=0
 copy.plan.forEach((y,i)=>{
  if(i>p)return
  if(y.done){parts.push([y.step,at/whole,y.done/whole]);at+=y.done}
  for(const g of copy.segments)if(g.p===i&&g.step!=='pause'){const n=length(g,now);parts.push([g.step,at/whole,n/whole]);at+=n}
 })
 if(over>=60)parts.push(['over',at/whole,over/whole])
 const ticks=[];let edge=0
 copy.plan.forEach((y,i)=>{edge+=i<p?spent(copy,i,now):i===p?Math.max(full,used):limit(copy,i);if(i<copy.plan.length-1)ticks.push(edge/whole)})
 const status=ended?(open?'Check in':'Complete'):copy.state==='paused'?'Paused':NAMES[s.step]
 return{l:copy,step:x.step,open,ended,over,counted:done,status,parts,ticks,clock:ended?clockText(done):open?clockText(used):clockText(Math.ceil(full-used)),
  sub:ended?long(done)+' counted':copy.state==='paused'?'Since '+timeOf(s.start):open?'Started '+timeOf(copy.startedAt):'Until '+timeOf(now+(full-used)*1000),
  method:runLine(l),label:quick(l)?status+(ended?'':'. '+long(Math.ceil(full-used))+' left'):status+'. '+long(done)+' counted'+(over>=60?', '+long(over)+' not confirmed':'')+(open||ended?'':', '+long(Math.ceil(full-used))+' left in this step')}
}
const arcs=v=>v.parts.filter(x=>x[2]>0).map(([kind,from,size])=>{
 const a=+(from*1000).toFixed(1),n=+(Math.min(1-from,size)*1000).toFixed(1)
 if(kind==='over'){let dash='';for(let i=0;i<n;i+=9)dash+='4 5 ';return'<circle class="over" r="142" cx="160" cy="160" pathLength="1000" stroke-dasharray="'+dash+'0 1000" stroke-dashoffset="'+-a+'"/>'}
 return kind==='break'?'':'<circle class="'+kind+'" r="142" cx="160" cy="160" pathLength="1000" stroke-dasharray="'+n+' 1000" stroke-dashoffset="'+-a+'"/>'
}).join('')+v.ticks.map(t=>'<line x1="160" y1="13" x2="160" y2="23" transform="rotate('+(t*360).toFixed(1)+' 160 160)"/>').join('')
const dial=v=>'<div class="f04-dial" data-live data-state="'+esc(v.state||'ready')+'" role="img" aria-label="'+esc(v.label)+'"><svg viewBox="0 0 320 320" aria-hidden="true"><circle class="track" r="142" cx="160" cy="160"/><g transform="rotate(-90 160 160)" class="arcs">'+arcs({...v,ticks:[]})+'</g><g class="ticks">'+arcs({parts:[],ticks:v.ticks})+'</g></svg>'+
 '<div><small data-f04-out="status">'+esc(v.status)+'</small><strong data-f04-out="clock"'+(v.clock.length>5?' class="long"':'')+'>'+esc(v.clock)+'</strong><span data-f04-out="sub">'+esc(v.sub)+'</span></div></div>'
function readyView(){
 const v=chosen(),plan=planOf(v.method),sum=plan.reduce((n,x)=>n+x.sec,0)
 let at=0
 const ticks=plan.slice(0,-1).map(x=>(at+=x.sec)/sum)
 return{state:'ready',status:'Ready',method:methodLine(v.method),pick:v.method,clock:v.method==='open'?'00:00':clockText(plan[0].sec),sub:v.method==='open'?'Counts up':'Until '+timeOf(Date.now()+sum*1000),parts:[],ticks,label:'Ready. '+(v.method==='open'?'Open-ended':long(sum)+' planned')}
}
const endText=l=>{
 const end=tail(l).end,open=!l.plan[tail(l).p]?.sec,late=Date.now()-end
 return late<6e4?(open?'You reached '+long(limit(l,tail(l).p))+'. Still studying?':'Session complete at '+timeOf(end)+'.'):(open?'Check-in was due ':'Planned end ')+(localDate(new Date(end))===localDate()?'':ui.date(localDate(new Date(end)))+' at ')+timeOf(end)+'. It is now '+timeOf(Date.now())+'.'
}
let setting=false
function question(l,where){
 const end=tail(l).end,late=(Date.now()-end)/1000,n=counted(l,end)
 return'<div class="f04-ask" role="group" aria-label="Finish this session"><p><strong>'+esc(endText(l))+'</strong><span>'+long(n)+' counted'+(late>=60?' · <span class="f04-hatch"></span> '+long(late)+' not confirmed':'')+'</span></p><div class="fx-actions">'+
  act('endat','End at '+timeOf(end),{kind:'primary'})+act('keep','Kept studying')+(setting?'':act('settime','Set time',{kind:'quiet'}))+'</div>'+
  (setting?'<form class="f04-set" data-f04-form="settime"><label>Stopped at <input class="fx-input" type="time" name="time" data-f04="stop-'+where+'" value="'+hhmm(end)+'"></label>'+K.button('Save',{attrs:{'data-f04-do':'savetime'}})+'<small class="st-error" role="alert"></small></form>':'')+'</div>'
}
const stepText=(x,sec)=>NAMES[x.step]+(!x.sec?'':sec<30?' under 1 min':' '+Math.max(1,Math.round(sec/60))+' min')
const journey=l=>{
 const p=tail(l).p
 return l.plan.length<2?'':'<ol class="f04-steps">'+l.plan.map((x,i)=>'<li'+(i===p?' aria-current="step"':'')+' class="'+(i<p?'past':'')+'">'+stepText(x,i<p?spent(l,i,Date.now()):x.sec)+'</li>').join('')+'</ol>'
}
const TIPS=['Look at something six metres away for 20 seconds.','Stand up and stretch your legs.','Drink some water.','Take five slow breaths.','Have a small snack.']
const sounds=()=>'<label class="f04-sound">'+icon(ambient?'audio-lines':'volume-x')+'<select class="fx-input" data-f04="ambient" aria-label="Background sound">'+[['','Sound off'],['white','White noise'],['brown','Brown noise'],['rain','Soft rain']].map(([v,t])=>'<option value="'+v+'"'+(v===ambient?' selected':'')+'>'+t+'</option>').join('')+'</select></label>'
const goalField=l=>'<input class="fx-input f04-goal" data-f04="goal" maxlength="160" placeholder="Goal for this session" aria-label="Goal for this session" value="'+esc(l?l.goal||'':draft.goal||'')+'">'
function runningHtml(v,where){
 const l=v.l,s=tail(l),lost=l.distractions.length,only=quick(l),rest=resting(l),next=only?chosen():null
 if(!mine(l))return'<div class="f04-ask"><p><strong>Running on another device</strong><span>'+esc(subjectName(s.subjectId))+(taskOf(s.taskId)?' · '+esc(taskOf(s.taskId).task):'')+'</span></p><div class="fx-actions">'+act('takeover','Take over',{kind:'primary'})+'</div></div>'
 const broken=fault&&fault.id===l.id
 return(broken?'<div class="f04-ask bad" role="alert"><p><strong>Not saved. Try again</strong><span>The browser refused to store it. Your '+long(v.counted)+' are still here.</span></p><div class="fx-actions">'+act('retry','Try again',{kind:'primary'})+'</div></div>':'')+
  (v.ended&&!broken?question(l,where):'')+
  (v.ended||broken?'':(rest?'':'<div class="f04-what">'+subjectSelect(s.subjectId,'live-subject')+taskSelect(s.taskId,s.subjectId,'live-task')+'</div>')+
  '<p class="f04-method"><strong data-f04-out="method">'+esc(v.method)+'</strong></p>'+journey(l)+
  (v.step==='break'?'<p class="fx-note">'+esc(TIPS[l.segments.length%TIPS.length])+(rest&&!only?' Your study is done. Starting something new saves it first.':'')+'</p>':'')+
  '<div class="f04-main">'+act('toggle',l.state==='paused'?'Resume':'Pause',{iconName:l.state==='paused'?'play':'',kind:l.state==='paused'?'primary large':'large'})+(l.plan[s.p+1]?act('skip','Skip step',{kind:'large'}):'')+(only?act('finish','End break',{kind:'large'})+act('begin','Study now',{kind:'primary large',attrs:{'aria-label':'Study now: '+beginLabel(next)}}):act('finish','Finish',{kind:l.state==='paused'?'large':'primary large',attrs:{'aria-label':'Finish and save '+long(v.counted)}}))+'</div>'+
  '<div class="f04-tools">'+(only?'':act('distract','Distraction'+(lost?' · '+lost:''),{kind:'quiet'})+act('mark',(isOpen(l)?'Lap':'Mark time')+(l.markers.length?' · '+l.markers.length:''),{kind:'quiet'}))+(v.step==='break'?'':act('break','Break 5 min',{kind:'quiet'}))+act('length',only?'Change length':'Length',{kind:'quiet',attrs:{'aria-haspopup':'dialog'}})+
   (only?'':isOpen(l)?act('reset','Reset',{kind:'quiet danger',attrs:{'aria-describedby':'f04-resets-'+where}}):act('discard','Discard',{kind:'quiet danger'}))+'</div>'+
  (isOpen(l)&&!only?'<p class="fx-note" id="f04-resets-'+where+'">Reset clears the time and laps without saving. Finish saves them.</p>':'')+
  '<div class="f04-extra">'+(only?'':goalField(l))+sounds()+'</div>')
}
const stars=rating=>'<div class="f04-stars" role="group" aria-label="Focus rating">'+[1,2,3,4,5].map(n=>'<button type="button" data-f04-do="rate:'+n+'" aria-pressed="'+(n===rating)+'" aria-label="'+ui.plural(n,'star')+'"'+(n<=rating?' class="on"':'')+'>★</button>').join('')+'</div>'
const lostList=list=>list.length?'<ul class="f04-lost" aria-label="Distractions">'+list.map(d=>'<li data-ref="distraction:'+esc(d.id)+'"><time>'+timeOf(new Date(d.time).getTime())+'</time><button type="button" class="f04-edit" data-edit="distraction:'+esc(d.id)+':reason">'+(esc(d.reason)||'Add a reason')+'</button><button type="button" class="f04-x" data-f04-do="undistract:'+esc(d.id)+'" aria-label="Remove distraction at '+timeOf(new Date(d.time).getTime())+'">×</button></li>').join('')+'</ul>':''
function doneHtml(){
 if(short)return'<section class="fx-panel f04-done" aria-label="Session not saved"><p><strong>'+long(rowsFrom(short.l,short.at).reduce((n,r)=>n+r.durationSec,0))+'</strong><span>Under a minute, so nothing was saved.</span></p><div class="fx-actions">'+act('keepshort','Keep anyway')+act('dismiss','Close',{kind:'quiet'})+'</div></section>'
 const rows=doneRows()
 if(!rows.length)return''
 const total=rows.reduce((n,r)=>n+r.durationSec,0),plan=rows.reduce((n,r)=>n+(r.plannedSec||0),0),rating=rows[0].rating||0,note=rows.map(r=>r.note).find(Boolean)||''
 const pairs=new Map()
 for(const r of rows){const k=r.subjectId+'|'+(r.taskId??'');pairs.set(k,[...(pairs.get(k)||[]),r])}
 const tasks=[...new Set(rows.map(r=>r.taskId).filter(x=>x!=null))].map(taskOf).filter(Boolean),t=topicOf(rows),level={low:'Not yet',medium:'Partly',high:'Yes'}
 return'<section class="fx-panel f04-done" aria-label="Finished session"><div class="f04-result"><p><strong>'+long(total)+'</strong><span>'+(plan?'of '+long(plan)+' planned':'counted')+(new Set(rows.map(r=>S.sessions.day(r))).size>1?' · split at midnight':'')+'</span></p>'+stars(rating)+'</div>'+
  '<input class="fx-input" data-f04="note" maxlength="500" placeholder="Note" aria-label="Session note" value="'+esc(note)+'">'+
  tasks.map(x=>'<label class="f04-check"><input type="checkbox" data-f04="taskdone:'+esc(x.id)+'"'+(x.completed?' checked':'')+'><span>Task done'+(tasks.length>1?' · '+esc(x.task):'')+'</span></label>').join('')+
  (t?'<div class="f04-topic"><span>How well do you know '+esc(t.topic.name)+' now?</span><div class="fx-seg" role="group" aria-label="Confidence">'+Object.entries(level).map(([k,text])=>'<button type="button" data-f04-do="know:'+k+'" aria-pressed="'+(prefs().know===rows[0].groupId+k)+'">'+text+'</button>').join('')+'</div></div>':'')+
  [...pairs.values()].map(list=>'<div class="f04-what">'+subjectSelect(list[0].subjectId,'done-subject:'+list[0].id,'Subject of this session')+taskSelect(list[0].taskId,list[0].subjectId,'done-task:'+list[0].id)+(pairs.size>1?'<span class="fx-num">'+long(list.reduce((n,r)=>n+r.durationSec,0))+'</span>':'')+'</div>').join('')+
  lostList(rows.flatMap(r=>r.distractions||[]))+
  '<div class="fx-actions">'+act('dontcount','Don’t count this',{kind:'quiet'})+act('dismiss','Close',{kind:'quiet'})+'</div></section>'
}
function detailHtml(l){
 if(!l||!mine(l)||l.segments.length<2&&!l.distractions.length&&!l.markers.length)return''
 return K.panel('<ol class="fx-list f04-line">'+l.segments.map((s,i)=>'<li class="fx-row"><span class="grow">'+NAMES[s.step]+(!COUNTS.has(s.step)?'':' · '+esc(taskOf(s.taskId)?.task||subjectName(s.subjectId)))+'</span>'+(i?'<button type="button" class="f04-edit fx-num" data-edit="edge:'+esc(s.id)+':start" aria-label="Change start '+timeOf(s.start)+'">'+timeOf(s.start)+'</button>':'<span class="fx-num">'+timeOf(s.start)+'</span>')+'<span class="fx-num">'+(s.end?long(length(s,s.end)):'now')+'</span></li>').join('')+'</ol>'+
  (l.markers.length?'<h3>'+(isOpen(l)?'Laps':'Marks')+'</h3><ul class="f04-lost">'+l.markers.map((m,i)=>'<li data-ref="lap:'+esc(m.id)+'"><time>'+timeOf(m.at)+'</time><button type="button" class="f04-edit" data-edit="lap:'+esc(m.id)+':label">'+(esc(m.label)||(isOpen(l)?'Lap ':'Mark ')+(i+1))+'</button><span class="fx-num">+'+clockText((m.at-(i?l.markers[i-1].at:l.startedAt))/1000)+'</span><button type="button" class="f04-x" data-f04-do="unmark:'+esc(m.id)+'" aria-label="Remove '+(isOpen(l)?'lap ':'mark ')+(i+1)+'">×</button></li>').join('')+'</ul>':'')+
  (l.distractions.length?'<h3>Distractions</h3>'+lostList(l.distractions):''),{title:'This session'})
}
const toggleRow=(name,label,on,o={})=>'<label class="f04-switch"><span>'+esc(label)+(o.hint?'<small>'+esc(o.hint)+'</small>':'')+'</span><input type="checkbox" role="switch" data-f04="'+name+'"'+(on?' checked':'')+(o.off?' disabled':'')+'></label>'
function optionsHtml(){
 const p=prefs(),r=p.rules,can='wakeLock'in navigator,permission='Notification'in window?Notification.permission:'none',usual=defaultMethod(),list=[...new Set([...METHODS.map(m=>m[0]),customMethod(),'25','open',usual].filter(Boolean))]
 return'<section class="fx-panel"><details data-key="f04-options"><summary>Timer options</summary><div class="f04-options"><div><h3>Session</h3>'+
  '<label class="f04-switch"><span>Default length</span><select class="fx-input" data-f04="default">'+list.map(m=>'<option value="'+m+'"'+(m===usual?' selected':'')+'>'+esc(methodTitle(m))+'</option>').join('')+'</select></label>'+
  '<label class="f04-switch"><span>Check in on open-ended sessions after<small>Used when the task has no estimate.</small></span><input class="fx-input" type="number" data-f04="check" min="10" max="480" value="'+p.checkMin+'" aria-label="Minutes before a check-in"></label>'+
  toggleRow('wake','Keep the screen on while running',can&&p.wake,{off:!can,hint:can?'':'Not supported in this browser'})+'</div><div><h3>Alerts</h3>'+
  '<label class="f04-switch"><span>Sound at the end of a step</span><select class="fx-input" data-f04="tone">'+[['beep','Beep'],['chime','Chime'],['bell','Bell'],['none','None']].map(([v,t])=>'<option value="'+v+'"'+(v===timerSound?' selected':'')+'>'+t+'</option>').join('')+'</select></label>'+
  '<div class="f04-switch"><span>Notifications<small>'+({granted:'On',denied:'Blocked in the browser settings',default:'Off',none:'Not supported in this browser'}[permission])+'</small></span>'+(permission==='default'?act('allow','Turn on',{small:true}):'')+'</div>'+
  '<p class="fx-note">Alerts need this app open in a tab. A closed app cannot alert you, but your time is still measured.</p></div><div><h3>Suggestions</h3>'+
  toggleRow('rule:block','Use the block planned for now',r.block)+toggleRow('rule:recommend','Suggest what to study next',r.recommend)+toggleRow('rule:usual','Show your usual length',r.usual)+toggleRow('rule:fit','Fit the time before the next block',r.fit)+
  '<p>'+act('resetrules','Reset suggestions',{kind:'quiet',small:true})+'</p></div></div></details></section>'
}
// Every session that ended today, counted the way Today and Logs count.
function countText(){
 const day={from:localDate(),to:localDate()},sec=S.sessions.total(day),full=cycles(day).filter(x=>x.completed).length
 return sec?ui.hours(sec)+' today · '+ui.plural(ledger.count(day),'session')+(full?' · '+ui.plural(full,'full cycle'):''):'Nothing studied yet today'
}
const link=(name,text,label)=>'<button type="button" class="st-link" data-f04-do="'+name+'" aria-label="'+esc(label)+'">'+esc(text)+'</button>'
const restDay=()=>S.isRest(new Date().getDay())
const headLinks=()=>{const goal=+getTodayGoal()*3600||0,text=restDay()?'Rest day':'Daily goal'+(goal?' '+ui.hours(goal):'');return link('logs',countText(),countText()+'. Open Logs')+'<span class="f04-links">'+link('goal',text,text+(restDay()?'. Change the daily goal':'. Change it'))+link('reports','Reports','Reports. Open Analytics')+'</span>'}

// ---------- Pages ----------

/** @type {HTMLElement|null} */
const host=S.host('F04')
const mounts=new Set()
/** @type {HTMLElement|null} */
let scene=null
const live2=l=>{const v=view(l);return{...v,state:mine(l)?v.l.state:'away'}}
const compact=l=>'<div class="f04-strip" data-state="'+l.state+'">'+(l.state==='ended'&&mine(l)&&!fault?question(l,'strip'):'<div class="f04-main"><strong class="f04-mini" data-f04-out="clock">'+esc(view(l).clock)+'</strong><span class="f04-minitext">'+esc(plainTitle(l))+'</span>'+(mine(l)?act('toggle',l.state==='paused'?'Resume':'Pause',{kind:l.state==='paused'?'primary':''})+act('finish',quick(l)?'End break':'Finish',{kind:l.state==='paused'?'':'primary'}):act('takeover','Take over'))+'</div>')+'</div>'
// Views that are not on screen are marked stale and drawn when they are shown, so writes elsewhere stay fast.
const VIEW={lobdellSection:'timer',v8Today:'today'}
const away=el=>{const sub=VIEW[el.closest('section[id]')?.id];return !!sub&&document.body.dataset.activeSub!==sub}
let stale=false
// Leaving a field redraws the page. A button that is held down stays in place until its click has run.
let held=false,late=false
document.addEventListener('pointerdown',e=>{held=e.target instanceof Element&&!!e.target.closest('.f04 button')},true)
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,()=>{if(held){held=false;if(late)setTimeout(render)}},true)
const MAIN='[data-f04-do="retry"],[data-f04-do="endat"],[data-f04-do="toggle"],[data-f04-do="begin"],[data-f04-do="takeover"]'
/** @param {Element|null|undefined} root */
const toMain=root=>{const el=root&&[...root.querySelectorAll(MAIN)].find(x=>x.getClientRects().length);if(el instanceof HTMLElement)el.focus({preventScroll:true})}
// When the button that was pressed is gone after a redraw, the main control takes the focus.
function drawIn(root,html){
 const was=document.activeElement,had=root.contains(was)
 K.draw(root,html)
 const now=document.activeElement
 if(had&&now!==was&&(!now||!root.contains(now)||now.matches('h2,h3')))toMain(root)
}
function render(){
 if(held){late=true;return}
 late=false
 const l=live()
 stale=false
 if(host&&away(host)&&!focusMode)stale=true
 else if(host){
  const v=l?live2(l):readyView()
  // The result opens beside the dial (below it on phones), so finishing never moves the dial.
  drawIn(host,K.head('Timer',{subHtml:headLinks(),actionsHtml:act('focus','Open Focus',{iconName:'maximize',attrs:{'aria-keyshortcuts':'F'}})})+
   '<section class="fx-panel f04-stage" aria-label="Session">'+dial(v)+'<div class="f04-side">'+doneHtml()+(l?runningHtml(v,'page'):strip('page')+extraHtml())+'</div></section>'+detailHtml(l)+optionsHtml())
  host.classList.add('f04')
 }
 for(const m of mounts){if(!m.isConnected){mounts.delete(m);continue}if(away(m)){stale=true;continue}m.classList.add('f04');drawIn(m,l?compact(l):doneHtml()+strip('strip'))}
 if(focusMode)drawFocus()
 clearWay()
}
// Notices keep off the main buttons of the session. When their usual place covers one, they move to the freest place below the header.
const NOTICES=byId('toastContainer'),HOLD='.f04-main button,.f04-ask button,.f04-stars button,.f04-strip [data-f04-do="begin"]'
const touch=(r,x)=>Math.max(0,Math.min(r.right,x.right)-Math.max(r.left,x.left))*Math.max(0,Math.min(r.bottom,x.bottom)-Math.max(r.top,x.top))
/** @param {boolean} [fresh] */
function clearWay(fresh=false){
 const box=NOTICES
 if(!box)return
 const root=focusMode?scene:host
 if(!box.childElementCount||!root||!onScreen()||box.parentElement!==document.body||document.querySelector('.st-menu')){box.removeAttribute('data-f04-up');return}
 const rects=(el,sel)=>[...el.querySelectorAll(sel)].map(x=>x.getBoundingClientRect()).filter(r=>r.width&&r.bottom>0&&r.top<innerHeight),hold=rects(root,HOLD)
 const covers=()=>{const at=box.getBoundingClientRect();return hold.some(r=>touch(at,r))}
 if(box.hasAttribute('data-f04-up')){if(!fresh&&!covers())return;box.removeAttribute('data-f04-up')}
 if(!covers())return
 const at=box.getBoundingClientRect(),others=rects(focusMode?root:document.body,'button,select,input,summary,a[href]')
 const low=Math.max(0,(focusMode?root.querySelector('.f04-top'):byId('mast'))?.getBoundingClientRect().bottom||0)+8
 let best=low,least=Infinity
 for(let y=low;y<=innerHeight-at.height-8;y+=6){
  const place={left:at.left,right:at.right,top:y,bottom:y+at.height},cost=others.reduce((n,r)=>n+touch(place,r),0)+hold.reduce((n,r)=>n+touch(place,r)*50,0)
  if(cost<least){least=cost;best=y}
 }
 box.style.setProperty('--f04-up',Math.round(best)+'px')
 box.setAttribute('data-f04-up','')
}
if(NOTICES)new MutationObserver(list=>clearWay(list.some(x=>[...x.addedNodes].some(n=>n instanceof HTMLElement)))).observe(NOTICES,{childList:true})
let settling=0
for(const type of ['scroll','resize'])addEventListener(type,()=>{if(NOTICES?.childElementCount&&!settling)settling=requestAnimationFrame(()=>{settling=0;clearWay()})},{capture:true,passive:true})
let painted=''
function paint(){
 const l=live()
 const key=l?l.id+l.state+l.segments.length+mine(l):'ready'
 if(key!==painted){painted=key;render()}
 mirror(l)
 if(l&&l.state==='running'&&mine(l))lobdellState.timeRemaining=Math.max(0,Math.ceil(limit(l,tail(l).p)-spent(l,tail(l).p,Date.now())))
 const v=l?live2(l):readyView()
 for(const root of [host,scene,...mounts]){
  if(!root)continue
  for(const el of root.querySelectorAll('[data-f04-out]')){const text=v[/** @type {HTMLElement} */(el).dataset.f04Out];if(text!=null&&el.textContent!==text)el.textContent=text}
  if('pick'in v)paintPick(root,v.pick)
  const d=root.querySelector('.f04-dial')
  if(!d)continue
  d.setAttribute('aria-label',v.label)
  const t=d.querySelector('.ticks'),lines=arcs({parts:[],ticks:v.ticks})
  if(!l&&t&&t.getAttribute('data-at')!==lines){t.setAttribute('data-at',lines);t.innerHTML=lines}
  const g=d.querySelector('.arcs'),html=arcs({...v,ticks:[]})
  if(g&&g.getAttribute('data-arcs')!==html){g.setAttribute('data-arcs',html);g.innerHTML=html}
 }
}
// Typing a length updates the page around the field and leaves the field alone.
function paintPick(root,method){
 const usual=method===defaultMethod(),put=(sel,off)=>root.querySelectorAll(sel).forEach(x=>{x.hidden=off})
 root.querySelectorAll('[data-f04-do^="method:"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.f04Do.slice(7)===method)))
 put('[data-f04-usual]',!usual);put('[data-f04-do="resetmethod"]',usual)
 root.querySelector('.f04-strip [data-f04-do="begin"]')?.setAttribute('aria-label',beginLabel(chosen()))
}
// The result rises in once, so finishing reads as one step.
const arrive=el=>{if(el instanceof HTMLElement&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.body.matches('.reduce-motion,.reduced-motion'))el.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:300,easing:'cubic-bezier(.21,1.35,.32,1)'})}
const focusDone=()=>{const root=focusMode?scene:document.body.dataset.activeSub==='timer'?host:null;focusOn(root,'.f04-stars button');arrive(root?.querySelector('.f04-done'))}

// ---------- Focus ----------

let lake=''
function landscape(){
 if(lake)return lake
 let seed=38
 const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647}
 const mountains=[[250,272,354,298,387,423,470,430,385,448,386,312,396,286,337,262,194],[330,311,404,425,373,470,506,513,475,519,432,421,464,413,329,384,293],[376,409,438,510,474,524,550,563,566,534,518,495,515,447,405,382,343],[425,473,493,532,552,586,603,612,609,597,576,558,521,508,451,421,396],[508,518,565,573,606,632,653,669,686,668,646,626,586,548,535,483,481]]
 const ridge=mountains.map((points,layer)=>{
  let path='M0 700',trees=''
  for(let x=0;x<1600;x+=5){
   const i=Math.floor(x/100),t=(x%100)/100,y=Math.round(points[i]*(1-t)+points[i+1]*t+Math.sin(x*.071+layer)*4+rand()*6)
   path+='L'+x+' '+y
   if(layer===4&&Math.abs(x-800)>380){
    const h=Math.round(7+rand()*Math.abs(x-800)*.055),w=Math.max(2,Math.round(h*.19)),px=x+Math.round(rand()*6-3)
    trees+='M'+px+' '+(y-h)+'L'+(px+w)+' '+(y+9)+'H'+(px-w)+'Z'
   }
  }
  return'<path fill="var(--ridge'+layer+')" d="'+path+'L1600 '+points[16]+'V700Z'+trees+'"/>'
 }).join('')
 let ripples=''
 for(let i=0;i<170;i++)ripples+='M'+Math.round(i<72?1280+(rand()-.5)*220:rand()*1600)+' '+Math.round(700+rand()*270)+'q'+Math.round(rand()*12+4)+' -2 '+Math.round(rand()*36+9)+' 0'
 return lake='<div class="f04-lake" aria-hidden="true"><svg viewBox="0 0 1600 1000" preserveAspectRatio="none"><defs><g id="f04-shore">'+ridge+'</g><linearGradient id="f04-water" x2="0" y2="1"><stop stop-color="var(--water)"/><stop offset="1" stop-color="var(--depth)"/></linearGradient>'+
  '<linearGradient id="f04-north" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#85efcd" stop-opacity="0"/><stop offset=".67" stop-color="#85efcd" stop-opacity=".12"/><stop offset="1" stop-color="#76f0d0" stop-opacity=".55"/></linearGradient><radialGradient id="f04-cloud"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>'+
  '<g class="f04-night"><path fill="url(#f04-north)" d="M0 0H1600V95C1170 410 850 10 458 182S140 290 0 136Z"/><path fill="url(#f04-north)" opacity=".42" d="M0 0H1600V55C1190 469 810 -20 410 160S112 240 0 88Z"/></g>'+
  '<g class="f04-day" opacity=".45"><ellipse cx="220" cy="178" rx="250" ry="26" fill="url(#f04-cloud)"/><ellipse cx="1350" cy="156" rx="310" ry="28" fill="url(#f04-cloud)"/></g>'+
  '<use href="#f04-shore"/><path fill="url(#f04-water)" d="M0 699h1600v301H0z"/><use href="#f04-shore" transform="translate(0 1134) scale(1 -.62)" opacity=".52"/><path stroke="var(--sunlight)" fill="none" stroke-width="1.4" opacity=".29" d="'+ripples+'"/>'+
  '<path fill="var(--ridge4)" d="M0 675H360L521 704L317 709L390 714L129 723L201 728L0 746Z M1600 663H1260L1120 701L1250 704L1220 707L1500 714L1340 721L1600 731Z"/></svg></div>'
}
S.scene={html:landscape}
function drawFocus(){
 if(!scene)return
 const l=live(),v=l?live2(l):readyView(),box=scene.querySelector('.f04-dock'),b=P.current(),next=P.next()
 const title=!l?'':plainTitle(l)
 K.draw(scene.querySelector('.f04-top'),'<strong>'+icon('book-open')+' Focus</strong><span>'+(b?esc(b.title||b.activity||'Block')+' until '+esc(P.clock(b.end)):'')+'</span>'+act('focus','',{iconName:'x',attrs:{'aria-label':'Exit Focus'}}))
 drawIn(box,(l?'<h2>'+esc(title)+'</h2>':doneHtml())+dial(v)+'<div class="f04-side">'+(l?runningHtml(v,'focus')+(l.distractions.length?lostList(l.distractions.slice(-3)):''):strip('focus')+extraHtml())+'</div>')
 const goal=Math.round(+getTodayGoal()*3600)||0,done=S.sessions.total({from:localDate(),to:localDate()})
 K.draw(scene.querySelector('.f04-foot'),'<span>'+(restDay()?'Rest day':goal?'Daily goal '+Math.round(done/goal*100)+'%':esc(countText()))+'</span><span>'+(next?'Next '+esc(next.title||next.activity||'block')+' at '+esc(P.clock(next.start)):esc(countText()))+'</span>')
}
let opener=null
function openFocus(open){
 focusMode=open
 document.body.classList.toggle('focus-mode-active',open)
 const main=byId('main-content')
 if(main)main.inert=open
 if(open){
  opener=document.activeElement
  if(!scene){
   scene=document.createElement('div')
   scene.id='f04Focus';scene.className='f04';scene.tabIndex=-1
   scene.setAttribute('role','dialog');scene.setAttribute('aria-modal','true');scene.setAttribute('aria-label','Focus')
   scene.innerHTML=landscape()+'<header class="f04-top"></header><div class="f04-dock"></div><footer class="f04-foot"></footer>'
   scene.addEventListener('keydown',e=>{
    if(e.key!=='Tab')return
    const list=/** @type {HTMLElement[]} */([...scene.querySelectorAll('button,select,input,summary')]).filter(x=>x.getClientRects().length&&!x.matches(':disabled')),i=list.indexOf(/** @type {any} */(document.activeElement))
    if(!e.shiftKey&&i===list.length-1||e.shiftKey&&i<=0){e.preventDefault();list.at(e.shiftKey?-1:0)?.focus()}
   })
   document.body.append(scene)
  }
  scene.hidden=false
  drawFocus();clearWay(true)
  ;(/** @type {HTMLElement} */(scene.querySelector('[data-f04-do="toggle"],[data-f04-do="begin"],[data-f04-do="endat"]'))||scene).focus({preventScroll:true})
 }else if(scene){
  scene.hidden=true
  render()
  const back=opener instanceof HTMLElement&&opener.isConnected&&opener!==document.body?opener:/** @type {HTMLElement|null} */(host.querySelector('[data-f04-do="focus"]')||document.querySelector('[data-do="focus"]'))
  if(back)back.focus({preventScroll:true})
 }
}
const flipFocus=()=>openFocus(!focusMode)

// ---------- Input ----------

function whyPopover(anchor){
 const v=chosen(),r=prefs().rules
 const order=[['origin','What you pressed Start on',true],['block','The block planned for now',r.block],['recommend','What is due, near an exam, or behind target',r.recommend],['last','What you used last',true]]
 ui.popover(anchor,el=>{
  el.classList.add('f04-pop')
  el.innerHTML='<h3>Why this is filled in</h3><p>The first match wins. You can change any field.</p><ol>'+order.map(([k,text,on])=>'<li'+(k===v.source?' aria-current="true"':'')+(on?'':' class="off"')+'>'+esc(text)+(k===v.source?' <b>'+esc(v.text)+'</b>':on?'':' (off)')+'</li>').join('')+'</ol>'
  const b=document.createElement('button');b.type='button';b.className='fx-btn small';b.textContent='Change rules'
  b.onclick=()=>{ui.closePopover();if(focusMode)openFocus(false);jump('timer');const d=host?.querySelector('details[data-key="f04-options"]');if(d){d.setAttribute('open','');d.scrollIntoView({block:'start'});focusOn(d,'summary')}}
  el.append(b)
 },{label:'Why this is filled in'})
}
function lengthPopover(anchor){
 const l=live()
 if(!l)return
 const p=tail(l).p,now=Math.round((l.plan[p].sec||spent(l,p,Date.now()))/60)
 ui.popover(anchor,(el,close)=>{
  el.classList.add('f04-pop')
  el.innerHTML='<h3>Length of this step</h3><div class="fx-actions"><button type="button" class="fx-btn small" data-n="'+(now+5)+'">Add 5 min</button><button type="button" class="fx-btn small" data-n="'+(now+15)+'">Add 15 min</button>'+(l.plan[p].step==='break'?'':'<button type="button" class="fx-btn small" data-n="0">Open-ended</button>')+'</div><form class="f04-set"><label>Minutes <input class="fx-input" type="number" name="n" min="1" max="600" value="'+now+'"></label><button class="fx-btn small">Set</button><small class="st-error" role="alert"></small></form>'
  const apply=n=>{const r=setLength(n);if(typeof r==='string')el.querySelector('.st-error').textContent=r;else{close();setTimeout(()=>{if(!document.activeElement||document.activeElement===document.body)focusOn(focusMode?scene:document.body.dataset.activeSub==='timer'?host:null,'[data-f04-do="length"]')})}}
  el.querySelectorAll('[data-n]').forEach(b=>b.addEventListener('click',()=>apply(+b.getAttribute('data-n'))))
  el.querySelector('form').addEventListener('submit',e=>{e.preventDefault();const n=+(/** @type {HTMLInputElement} */(el.querySelector('input'))).value;if(n>=1)apply(n);else el.querySelector('.st-error').textContent='Use 1 or more'})
 },{label:'Length of this step'})
}
/** @param {any} [over] */
function begin(over={}){
 const l=live()
 if(l&&!mine(l)){elsewhere();return false}
 if(l&&l.state!=='ended'&&!resting(l))return busy(l,over)
 if(!over.method&&!keepTyped()){showToast(draft.bad,'warning');focusOn(focusMode?scene:host,'[data-f04="minutes"]');return false}
 const v=chosen(),method=over.method||v.method
 // Custom steps that start become the saved ones.
 const typed=prefs().custom
 if(Array.isArray(typed)&&method===typed.map(Number).join('/'))keepCustom(method)
 return start({...pick(v,REFS),origin:v.key||origin,reason:v.text,goal:draft.goal,toast:false,...over,method})
}
// Stores the typed length for the day. A length that can't be used is named beside the field, and the method before it stays.
function keepTyped(){
 const method=typedMethod()
 draft.bad=typedProblem()
 if(method){delete draft.typed;setPick(method)}
 markLength()
 return!draft.bad
}
const markLength=()=>{for(const root of [host,scene,...mounts])root?.querySelectorAll('[data-f04-long]').forEach(p=>{
 if(p.textContent!==(draft.bad||''))p.textContent=draft.bad||''
 const field=p.parentElement.querySelector('[data-f04="minutes"]');if(draft.bad)field?.setAttribute('aria-invalid','true');else field?.removeAttribute('aria-invalid')
})}
const keepCustom=method=>{
 const n=method.split('/').map(Number)
 pomodoroVariantSettings.custom={work:n[0],process:n[1],break:n[2],name:'Custom'}
 S.write('study_custom_timer',pomodoroVariantSettings.custom)
 setPrefs(p=>{delete p.custom})
}
// The three custom fields as numbers. An empty field is not a zero.
const customBox=box=>[0,1,2].map(i=>{const v=box.querySelector('[data-f04=custom'+i+']').value;return v===''?NaN:+v})
function refuseCustom(box,n){
 const problem=stepsProblem(n)
 if(!problem)return false
 const off=(x,i)=>!(Number.isInteger(x)&&x>=(i?0:1)&&x<=(i?60:180)),bad=problem===WHOLE?n.findIndex(x=>Number.isFinite(x)&&!Number.isInteger(x)):n.findIndex(off),out=box.parentElement.querySelector('[data-f04-error]')
 if(out)out.textContent=problem
 focusOn(box,'[data-f04=custom'+bad+']')
 return true
}
function saveTime(form){
 const l=live(),v=form.querySelector('input[type=time]').value,error=form.querySelector('.st-error')
 if(!l||!v)return
 const d=new Date();d.setHours(+v.slice(0,2),+v.slice(3),0,0)
 let t=d.getTime()
 while(t>Date.now())t-=864e5
 if(t<l.startedAt){error.textContent='The session started at '+timeOf(l.startedAt)+'. Use a later time.';return}
 setting=false;finish({at:t})
}
const noTyped=()=>{delete draft.typed;delete draft.bad}
const DO={
 begin:()=>begin(),
 method:m=>{noTyped();setPick(m);render()},
 once:m=>{noTyped();setPick(m,true);render()},
 resetmethod:()=>{delete draft.method;noTyped();S.quietly(()=>setPrefs(p=>{delete p.pick;delete p.once}));render();toMain(focusMode?scene:host)},
 custom:(_,el)=>{
  const box=el.closest('.f04-custom'),n=customBox(box)
  if(refuseCustom(box,n))return
  keepCustom(n.join('/'));noTyped()
  begin({method:n.join('/')})
 },
 resetcustom:()=>{
  const own=[customMethod(),prefs().custom?.join('/')]
  S.undo.run('Custom steps reset to '+SUGGESTED,()=>{localStorage.removeItem('study_custom_timer');setPrefs(p=>{delete p.custom;if(p.pick&&own.includes(p.pick.method))delete p.pick})})
  render();focusOn(focusMode?scene:host,'[data-f04="custom0"]')
 },
 rest:n=>takeBreak(+n),
 default:m=>{S.settings.set('focusMethod',m,'Default length is now '+methodTitle(m));sync();render()},
 why:(_,el)=>whyPopover(el),
 notthis:()=>{const key=chosen().key;if(key){if(origin===key)origin='';draft=pick(draft,['method','typed','bad','goal']);S.today.notNow(key);render()}},
 toggle:()=>toggle(),skip:()=>skip(),finish:()=>finish(),discard:()=>cancel(),reset:()=>reset(),break:()=>takeBreak(5),mark:()=>mark(),distract:()=>distract(),
 length:(_,el)=>lengthPopover(el),takeover:()=>takeOver(),
 retry:()=>finish(fault?{at:fault.at}:{}),
 endat:()=>{const l=live();if(l)finish({at:tail(l).end})},
 keep:()=>keep(),
 settime:(_,el)=>{setting=true;if(sheet?.el.contains(el)){sheet.body.innerHTML=question(live(),'sheet')}render();const root=sheet?sheet.body:focusMode?scene:host;root?.querySelector('input[type=time]')?.focus()},
 savetime:(_,el)=>saveTime(el.closest('form')),
 rate:n=>{const now=doneRows()[0]?.rating;correctDone({rating:+n===now?0:+n},'Session rated');render()},
 know:level=>{
  const rows=doneRows(),t=topicOf(rows)
  if(t)S.undo.run(t.topic.name+' set to '+{low:'not yet known',medium:'partly known',high:'known'}[level],()=>{t.topic.confidence=level;saveExams();setPrefs(p=>{p.know=rows[0].groupId+level});try{renderExamCountdown()}catch{}})
  render()
 },
 dontcount:()=>{
  const rows=doneRows();if(!rows.length)return
  const name=ledger.name({...rows[0],subject:[...new Set(rows.map(r=>r.subject))].join(' and '),durationSec:rows.reduce((n,r)=>n+r.durationSec,0)})
  S.undo.run(name+' no longer counts in your totals. It stays in Logs.',()=>{for(const r of rows)S.sessions.remove(r.id)})
  render()
 },
 keepshort:()=>finish({keep:true}),
 dismiss:()=>{short=null;if(prefs().done)S.undo.run('Result closed',()=>setPrefs(p=>{delete p.done}),{toast:false});render();focusOn(focusMode?scene:host,'[data-f04-do="begin"]')},
 undistract:id=>undistract(id),
 unmark:id=>{
  const l=live(),i=l?l.markers.findIndex(m=>m.id===id):-1,m=l?.markers[i];if(!m)return
  change('Mark removed',l=>{l.markers=l.markers.filter(m=>m.id!==id)},{message:(isOpen(l)?'Lap ':'Mark ')+(m.label?'"'+clip(m.label,40)+'"':i+1)+' at '+timeOf(m.at)+' removed. Your study time stays the same.'})
 },
 logs:()=>S.open({feature:'logs'}),reports:()=>S.open({feature:'analytics'}),
 goal:(_,el)=>S.setup?.goal?S.setup.goal(el):window.editDeskGoal(),

 focus:()=>flipFocus(),
 allow:async()=>{
  const answer=await Notification.requestPermission()
  // Reminders start once the browser allows them.
  if(answer==='granted')initializeNotifications()
  showToast({granted:'Notifications on',denied:'Notifications are blocked in the browser settings.'}[answer]||'Notifications stay off.',answer==='denied'?'warning':'info')
  render();focusOn(host,'details[data-key="f04-options"] '+(answer==='default'?'[data-f04-do="allow"]':'summary'))
 },
 resetrules:()=>{S.undo.run('Suggestions reset',()=>setPrefs(p=>{p.rules={...RULES}}));render()}
}
document.addEventListener('click',e=>{
 const el=e.target instanceof Element&&e.target.closest('[data-f04-do]')
 if(!(el instanceof HTMLElement)||!el.closest('.f04'))return
 const[name,...rest]=el.dataset.f04Do.split(':')
 DO[name]?.(rest.join(':'),el)
})
document.addEventListener('submit',e=>{if(e.target instanceof HTMLElement&&e.target.dataset.f04Form==='settime'){e.preventDefault();saveTime(e.target)}})
let typing=0
/** @type {(()=>void)|null} */
let pendingNote=null
const flushNote=()=>{clearTimeout(typing);const fn=pendingNote;pendingNote=null;fn?.()}
document.addEventListener('input',e=>{
 const el=e.target
 if(!(el instanceof HTMLInputElement)||!el.closest('.f04'))return
 const name=el.dataset.f04||''
 if(name==='minutes'){draft.typed=el.value;draft.bad='';markLength();paint()}
 else if(name.startsWith('custom')){
  // Typed steps are kept before they start, and the dial follows them.
  const box=el.closest('.f04-custom'),n=customBox(box),out=box.parentElement.querySelector('[data-f04-error]'),fields=/** @type {HTMLInputElement[]} */([...box.querySelectorAll('input')]).map(x=>x.value)
  if(out)out.textContent=''
  try{S.quietly(()=>setPrefs(p=>{p.custom=fields}))}catch{}
  ;/** @type {HTMLElement} */(box.querySelector('[data-f04-do="resetcustom"]')).hidden=fields.join('/')===SUGGESTED
  if(!stepsProblem(n)){noTyped();setPick(n.join('/'));paint()}
 }
 else if(name==='goal'&&!live())draft.goal=el.value
 else if(name==='note'){
  const rows=doneRows(),value=el.value
  clearTimeout(typing)
  pendingNote=()=>{if((rows.at(-1)?.note||'')!==value.trim())S.undo.run('Note changed',()=>{S.sessions.correct(rows.at(-1).id,{note:value.trim()},{toast:false});feedRatings(rows)},{toast:false})}
  typing=window.setTimeout(flushNote,500)
 }
})
document.addEventListener('focusout',e=>{if(e.target instanceof HTMLElement&&e.target.dataset.f04==='note')flushNote()})
document.addEventListener('keydown',e=>{
 if(e.key!=='Enter'||!(e.target instanceof HTMLInputElement)||!e.target.closest('.f04'))return
 const name=e.target.dataset.f04||''
 if(name==='minutes'){e.preventDefault();begin()}
 else if(name.startsWith('custom')){e.preventDefault();DO.custom('',e.target)}
})
// A new subject is chosen in the field that asked for it. Without one the field keeps its subject.
addEventListener('change',async e=>{
 const el=e.target,root=el instanceof HTMLSelectElement&&el.value==='__new'&&el.closest('.f04')
 if(!root)return
 e.stopImmediatePropagation()
 const same='[data-f04="'+CSS.escape(el.dataset.f04)+'"]'
 el.value=[...el.options].find(o=>o.defaultSelected)?.value??'Other'
 el.focus({preventScroll:true})
 const subject=await ui.addSubject()
 render()
 const now=root.querySelector(same)
 if(subject&&now instanceof HTMLSelectElement){now.value=subject.code;now.dispatchEvent(new Event('change',{bubbles:true}))}
 focusOn(root,same)
},true)
const idBy=code=>S.subjects.byCode(code)?.id||'s-other'
document.addEventListener('change',e=>{
 const el=/** @type {any} */(e.target)
 if(!el?.dataset?.f04||!el.closest('.f04'))return
 const[name,...rest]=el.dataset.f04.split(':'),id=rest.join(':'),task=()=>taskOf(el.value||null)
 if(name==='subject'){const t=taskOf(chosen().taskId),sid=idBy(el.value);draft={...pick(draft,['method','typed','bad','goal']),subjectId:sid,...(t&&taskSubject(t)===sid&&{taskId:t.id})}}
 else if(name==='task'){const t=task();draft={...pick(draft,['method','typed','bad','goal']),subjectId:t?taskSubject(t):chosen().subjectId,...(t&&{taskId:t.id})}}
 else if(name==='live-subject'){const t=taskOf(tail(live()).taskId),sid=idBy(el.value);switchTo({subjectId:sid,taskId:t&&taskSubject(t)===sid?t.id:null})}
 else if(name==='live-task')switchTo({taskId:task()?.id??null})
 else if(name==='done-subject'||name==='done-task'){
  const rows=doneRows(),row=rows.find(r=>r.id===id),same=rows.filter(r=>row&&r.subjectId===row.subjectId&&r.taskId===row.taskId),t=name==='done-task'?task():null
  const fields=name==='done-subject'?{subjectId:idBy(el.value)}:{taskId:t?t.id:null,...(t&&{subjectId:taskSubject(t)})}
  S.undo.run('Session corrected',()=>{for(const r of same)S.sessions.correct(r.id,fields,{toast:false})},{message:'Session corrected'})
 }
 else if(name==='taskdone'){const t=taskOf(id);if(t&&!!t.completed!==el.checked)toggleComplete(t.id)}
 // The page is drawn once the field has been left, so Tab reaches the next control.
 else if(name==='minutes'){keepTyped();setTimeout(render);return}
 else if(name==='goal'){setGoal(el.value.trim());if(!live())return}
 else if(name==='ambient')return playAmbient(el.value)
 else if(name==='default')return DO.default(el.value)
 else if(name==='check'){const n=+el.value;if(Number.isInteger(n)&&n>=10&&n<=480)S.undo.run('Check-in after '+n+' min',()=>setPrefs(p=>{p.checkMin=n}));else showToast('Use 10 to 480 whole minutes.','warning')}
 else if(name==='wake'){S.undo.run('Screen '+(el.checked?'stays on':'can sleep'),()=>setPrefs(p=>{p.wake=el.checked}));wake()}
 else if(name==='tone'){S.undo.run('Timer sound changed',()=>{timerSound=el.value;localStorage.setItem('timerSound',el.value);setPrefs(p=>{p.sound=el.value})});try{playTimerSound()}catch{}}
 else if(name==='rule')S.undo.run('Suggestion '+(el.checked?'on':'off'),()=>setPrefs(p=>{p.rules[id]=el.checked}))
 else return
 render()
})
// On Today, a subject picked during a session moves the session.
document.addEventListener('click',e=>{
 const b=e.target instanceof Element&&e.target.closest('#subjectOptions button'),l=live()
 if(!b||!l||l.state==='ended')return
 e.preventDefault();e.stopImmediatePropagation()
 ;/** @type {HTMLDialogElement} */(byId('pickSubject')).close()
 const code=b.textContent.trim()
 switchTo({subjectId:code==='Free study'?'s-other':idBy(code)})
 v8Render()
},true)

// The stopwatch opened from Settings goes back there on Escape. A running session keeps running.
let cameFrom=false
S.keys.register({key:'Escape',scope:'timer',label:'Back to Settings from the stopwatch',when:()=>cameFrom&&!palette(),run:()=>{
 cameFrom=false;S.back()
 const button=document.querySelector('[data-feature="F11"] [data-act="stopwatch"],[data-feature="F11"] [data-k="act:stopwatch"]')
 // The page goes back to its old scroll place first.
 if(button instanceof HTMLElement){button.focus({preventScroll:true});requestAnimationFrame(()=>requestAnimationFrame(()=>button.scrollIntoView({block:'center',behavior:'instant'})))}
}})
const palette=()=>byId('commandOverlay')?.classList.contains('active')
for(const scope of ['focus','timer']){
 const inside=scope==='focus'
 S.keys.register({key:' ',scope,label:'Pause or resume',when:()=>!palette()&&(inside||!!live()),run:e=>{if(e.repeat)return;const l=live();if(!l)begin();else if(l.state!=='ended')toggle()}})
 S.keys.register({key:'f',scope,label:inside?'Leave Focus':'Open Focus',when:()=>!palette(),run:flipFocus})
 S.keys.register({key:'Mod+Enter',scope,label:'Finish the session',when:()=>!!live(),run:()=>finish()})
}
S.keys.register({key:'d',scope:'focus',label:'Log a distraction',when:()=>!palette()&&!(live()&&quick(live())),run:()=>distract()})
S.keys.register({key:'s',scope:'focus',label:'Skip this step',when:()=>!palette()&&!!live()&&live().state!=='ended',run:()=>skip()})
S.keys.register({key:'Escape',scope:'focus',label:'Leave Focus',when:()=>!palette(),run:()=>openFocus(false)})
// Escape in a field leaves the field first. In the palette it closes only the palette.
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||!focusMode)return
 if(palette()){e.preventDefault();e.stopImmediatePropagation();closeCommandPalette();scene?.focus({preventScroll:true})}
 else if(e.target instanceof HTMLElement&&scene?.contains(e.target)&&e.target.matches('input,select')){e.preventDefault();e.stopImmediatePropagation();scene.focus({preventScroll:true})}
},true)

// ---------- Other features ----------

const watchers=new Set()
function current(){
 const l=live()
 if(!l)return null
 const v=view(l),s=tail(v.l)
 return{id:l.id,state:v.l.state,step:s.step,title:plainTitle(v.l),quick:quick(v.l),...pick(s,REFS),clock:v.clock,countedSec:Math.round(v.counted),plannedSec:l.plannedSec||0,mine:mine(l),startedAt:l.startedAt,...(v.ended&&{endedAt:s.end})}
}
// The live session of this device for nudges. Study before a pause or a break is included.
function running(){
 const l=live()
 if(!l||!mine(l))return null
 const now=Date.now();advance(l,now)
 const s=tail(l)
 return{paused:l.state!=='running',step:l.plan[s.p].step,studiedSec:Math.round(counted(l,now)),taskId:s.taskId??null,subjectId:s.subjectId}
}
const methods=()=>[...METHODS.map(m=>m[0]),customMethod()].filter((m,i,list)=>m&&list.indexOf(m)===i).map(m=>({id:m,name:methodKind(m)||'Custom',steps:methodName(m),total:minutesOf(m),usual:m===defaultMethod()}))
// Selects a method on the Timer. A running session keeps its own.
function pickMethod(id){
 const ok=validMethod(id)
 if(ok){noTyped();setPick(id)}
 jump('timer');render()
 const d=host?.querySelector('details[data-key="f04-more"]')
 if(d&&!live()){d.setAttribute('open','');focusOn(d,'[aria-pressed="true"]')||focusOn(host,'.f04-length [aria-pressed="true"]')}else toMain(host)
 return ok
}
S.session={start,play,prepare,pause,resume,toggle,skip,finish,cancel:()=>cancel(),switchTo,running,methods,pickMethod,cycles,takeBreak,setLength,distract,undistract,mark,takeOver,current,
 on:fn=>{watchers.add(fn);return()=>watchers.delete(fn)},
 strip:(el,o={})=>{if(o.origin)origin=o.origin;mounts.add(el);render();return()=>{mounts.delete(el);el.replaceChildren()}},
 openFocus:()=>{if(!focusMode)openFocus(true)}}
S.actions.register('task',t=>t.completed?null:{label:'Start focus',run:()=>play(t.id)})
S.facts.register('task','sessions',t=>{
 const rows=S.sessions.list({taskId:t.id}),rated=rows.filter(r=>r.rating),old=(t.sessionNotes||[]).filter(n=>n.text||n.rating),notes=[...rows.map(r=>r.note),...old.map(n=>n.text)].filter(Boolean)
 const marks=[...rated.map(r=>r.rating),...old.map(n=>n.rating).filter(Boolean)]
 if(!marks.length&&!notes.length)return null
 return{text:[marks.length&&'Focus '+Math.round(marks.reduce((a,b)=>a+b,0)/marks.length*10)/10+' of 5',notes.length&&ui.plural(notes.length,'note')].filter(Boolean).join(' · '),why:notes.join('\n')}
})
for(const[id,title,words,run]of/** @type {[string,string,string,()=>any][]} */([
 ['focus-start','Start a session','focus timer study begin',()=>begin({toast:true,go:true})],['focus-pause','Pause or resume the session','timer stop continue',toggle],['focus-finish','Finish the session','timer stop end save',()=>finish()],
 ['focus-open','Open Focus','full screen lake',()=>openFocus(true)],['focus-distract','Log a distraction','distract interrupted phone',()=>distract()],['focus-stopwatch','Open the stopwatch','stopwatch lap count up open-ended',()=>window.showStopwatch()]]))S.commands.register({id,title,words,run})
const breakLength=t=>t?parseInt(t,10):5
S.commands.register({id:'focus-break',title:'Take a quick break',words:['break','quick break','take a break','rest'],args:'5, 10 or 15',problem:t=>breakLength(t)>=1&&breakLength(t)<=60?'':'Use 1 to 60 minutes',preview:t=>breakLength(t)+' min. Type a length, such as break 10',run:t=>takeBreak(breakLength(t))})

// Logs show the rating and note of each session until the new Logs page is there.
if(!S.replaced.has('F10')){
 const draw=window.renderSessionLog
 window.renderSessionLog=function(){
  draw()
  const today=localDate(),list=currentWeekSessions.filter(s=>localDate(new Date(s.timestamp))===today).sort((a,b)=>new Date(b.timestamp).getTime()-new Date(a.timestamp).getTime())
  document.querySelectorAll('#sessionLog .session-item').forEach((el,i)=>{
   const row=list[i]?.sid&&S.sessions.get(list[i].sid),text=row&&[row.rating&&row.rating+' of 5',row.note].filter(Boolean).join(' · ')
   if(text){const p=document.createElement('div');p.className='session-time';p.textContent=text;el.querySelector('.session-info')?.append(p)}
  })
 }
}

// ---------- Older names ----------

const nothing=()=>{},toTimer=()=>{jump('timer');render()}
const variantMethod=type=>METHODS.find(m=>m[2]===type)?.[0]||(type==='quick25'?'25':type==='stopwatch'?'open':type==='custom'||type==='_customApplied'?customMethod():/^preset-\d+$/.test(type)?type.slice(7):null)
Object.assign(window,{
 startTimer:play,startTimerWithCyclePicker:play,startTimerInterval:tick,
 pauseTimer:()=>{if(activeTimerId!=null)pause()},resumeTimer:()=>{if(activeTimerId!=null)resume()},stopTimer:()=>{if(activeTimerId!=null)finish()},
 finalizeStopTimer:(todo,totalSeconds,details)=>{if(todo&&totalSeconds>0)S.sessions.add({subject:todo.subject,durationSec:totalSeconds,source:'task',taskId:todo.id,...details})},
 restoreActiveTimers:boot,
 showSessionNotesModal:toTimer,showSessionRatingModal:toTimer,skipSessionNotes:nothing,
 setSessionRating:n=>{if(doneRows().length)correctDone({rating:+n},'Session rated')},saveSessionNotes:flushNote,saveSessionRating:flushNote,
 lobdellStart:(minutes,subject,quick=false)=>{
  const l=live(),n=minutes==null?null:+minutes,usual=defaultMethod()
  if(l&&l.state!=='ended')return false
  if(n!=null&&!(n>=1/60&&n<=180)){showToast(LONG,'warning');return false}
  const plan=n==null?null:quick||usual==='open'?[{step:'study',sec:Math.round(n*60)}]:planOf(usual).map((x,i)=>i?x:{...x,sec:Math.round(n*60)})
  const v=chosen(),code=subject||null
  return start({...(code?{subject:code}:pick(v,REFS)),...(plan?{plan,method:quick?String(n):n+usual.slice(usual.indexOf('/'))}:{}),toast:true})
 },
 updateLobdellClock:sync,logLobdellPhase:nothing,startLobdellInterval:tick,lobdellNextStep:skip,lobdellSkipStep:skip,lobdellComplete:()=>{finish()},
 lobdellPause:()=>{pause()},lobdellResume:()=>{resume()},lobdellStop:()=>{if(live())finish()},
 updateLobdellUI:sync,updateLobdellUIWithFocus:sync,updateLobdellControls:nothing,updateLobdellStepIndicators:nothing,updateLobdellContext:nothing,loadLobdellState:sync,saveLobdellState:sync,
 fmShowCompletionCard:()=>S.session.openFocus(),fmOnContinue:()=>{if(!live())begin()},fmOnSwitchTask:()=>{S.session.openFocus();focusOn(scene,'[data-f04$="task"]')},
 fmTapStartTodo:()=>{const t=todos.find(t=>!t.completed&&!t.archived);if(!live()&&t)draft={...draft,subjectId:taskSubject(t),taskId:t.id};S.session.openFocus();render()},
 fmDismissCyclePicker:()=>{_fmPendingTodoId=null},
 fmStartCycle:type=>{
  const method=typeof type==='number'?String(type):variantMethod(String(type)),task=taskOf(_fmPendingTodoId)
  _fmPendingTodoId=null
  if(!method)return
  const l=live()
  if(l&&l.state!=='ended')finish()
  if(start({method,...(task?{taskId:task.id}:pick(chosen(),REFS))}))S.session.openFocus()
 },
 fmStopCycle:()=>{finish()},fmPause:()=>{pause()},fmResume:()=>{resume()},fmRenderState:render,fmUpdateLobdellStrip:render,
 toggleFocusMode:flipFocus,updateFocusMode:()=>{if(focusMode)render()},startFocusTimer:nothing,stopFocusTimer:nothing,updateFocusTimer:nothing,
 focusStartTodoTimer:()=>window.fmTapStartTodo(),startFocusTodoTimer:()=>window.fmTapStartTodo(),focusOpenLobdell:()=>{openFocus(false);jump('timer')},
 toggleFirstTimer:()=>{if(live()){toggle();return}const t=todos.find(t=>!t.completed&&!t.archived);if(t)play(t.id)},
 startPresetTimer:minutes=>start({...pick(chosen(),REFS),method:String(minutes),toast:true}),
 selectPomodoroVariant:variant=>{const m=variantMethod(variant);if(!m)return;currentPomodoroVariant=variant;S.undo.run('Default length is now '+methodTitle(m),()=>{localStorage.setItem('pomodoroVariant',variant);S.settings.set('focusMethod',m)});sync();render()},
 loadPomodoroVariant:()=>{const c=customMethod();if(c){const n=c.split('/').map(Number);pomodoroVariantSettings.custom={work:n[0],process:n[1],break:n[2],name:'Custom'}}sync();render()},
 showCustomTimerModal:()=>{toTimer();const d=host?.querySelector('details[data-key="f04-more"]');if(d){d.setAttribute('open','');focusOn(d,'input')}},
 applyCustomTimer:()=>{const m=customMethod();return m?begin({method:m}):false},applyTimerSettings:()=>{sync();render()},
 showStopwatch:()=>{
  const l=live(),going=l&&l.state!=='ended'
  if(!l){draft.method='open';noTyped()}
  const back=document.body.dataset.activeSub==='settings'
  if(back)S.open({feature:'timer'})
  toTimer();toMain(host)
  cameFrom=back
  if(going&&mine(l)&&!isOpen(l))showToast(titleOf(l)+(quick(l)?' is running. End it':l.state==='paused'?' is paused. Finish it':' is running. Finish it')+' to use the stopwatch.','info')
 },closeStopwatch:nothing,updateStopwatchUI:render,toggleStopwatch:()=>{live()?toggle():begin({method:'open'})},resetStopwatch:()=>{reset()},lapStopwatch:()=>{mark()},
 logDistraction:()=>distract(),startBreakTimer:minutes=>{if(takeBreak(minutes||5)===true)jump('timer')},updateBreakTimer:tick,endBreak:()=>{const l=live();if(l&&l.plan[tail(l).p].step==='break')skip()},
 checkMinSessionWarning:()=>Promise.resolve(true),
 editSessionGoal:()=>{toTimer();focusOn(host,'[data-f04="goal"]')},
 updateSessionGoalDisplay:()=>{const el=byId('sessionGoalText');if(el)el.textContent=sessionGoal||'Set a goal for this session'},
 showTimerSummary:(subject,sec)=>showToast(subject+' · '+long(sec)+' saved','success'),
 startStudySession:nothing,endStudySession:nothing,
 suggestBreak:(_,minutes)=>{const l=live();if(l&&l.state==='running'&&l.plan[tail(l).p].step!=='break')showToast('You have studied for '+long(counted(l,Date.now()))+'. Time for a break?','info',{label:'Take '+minutes+' min',fn:()=>takeBreak(minutes)})},
 renderFocusMiniTodos:nothing,
 v8FreeFlow:()=>{draft={...draft,method:'open',subjectId:'s-other'};toTimer();focusOn(host,'[data-f04-do="begin"]')}
})

// ---------- Loading ----------

if(document.readyState!=='loading')boot()
else document.addEventListener('DOMContentLoaded',()=>{if(!booted)boot()})
S.on([LIVE],()=>{sync();render();for(const fn of [...watchers])try{fn(current())}catch(error){console.warn('[Study] session watcher failed',error)}})
S.on([PREFS,LEDGER,'todosState_v4','settings_v4','study_subjects_v1','scheduleState_v4','study_schedule_dates_v1','study_today_v1','exams_v1','distractions_v1','study_custom_timer'],()=>render())
S.onRefresh([LIVE,PREFS,OLD,'settings_v4','distractions_v1','timerSound'],()=>{timerSound=localStorage.getItem('timerSound')||'beep';fault=null;sync();render()})
document.addEventListener('studyview',()=>{showSound();clearWay();if(document.body.dataset.activeSub!=='timer')cameFrom=false;if(stale)render();if(document.body.dataset.activeSub!=='timer')return;render();ask();if(live()?.state==='ended')focusOn(host,'[data-f04-do="endat"]')})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick();wake()})
addEventListener('pageshow',()=>tick())
S.tick(()=>{tick();if(!live()||live().state!=='running')render()})
setInterval(()=>{if(!document.hidden&&live()?.state==='running')tick()},1000)
S.device.id().then(async id=>{
 me=await S.device.get('id')?id:''
 const l=live()
 if(l&&!l.device&&me){l.device=me;try{S.write(LIVE,l)}catch{}}
 ready=true
 tick();render()
})
})()
