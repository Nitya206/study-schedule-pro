// F06. Attendance. Classes come from the planner for linked courses, and nothing counts until the student confirms it.
;(()=>{
const S=Study,ui=S.ui,K=S.kit,P=S.planner,esc=ui.esc,plural=ui.plural
if(!S.replaced.has('F06'))return
const host=S.host('F06'),KEY='attendanceState_v1'
const TYPES=[['present','Present'],['absent','Absent'],['duty','Duty leave'],['cancelled','Cancelled']]
const WORD=Object.fromEntries(TYPES),KINDS=[['L','Lecture'],['P','Lab'],['T','Tutorial'],['','Other']]
const DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
const EXTRA_SLOT=100000,LOOK_BACK=28
const today=()=>localDate(),num=v=>Number.isFinite(+v)?+v:0,sum=list=>list.reduce((n,x)=>n+x,0)
const clean=t=>String(t??'').replace(/[^a-z0-9]/gi,'').toUpperCase()
const kindWord=k=>({L:'Lecture',P:'Lab',T:'Tutorial'}[k]||'')

// ---------- Courses ----------

/** @returns {any[]} */
const courses=(all=false)=>(attendanceState.subjects||[]).filter(c=>all||!c.archived)
/** @returns {any} */
const course=(id,s=attendanceState)=>(s.subjects||[]).find(c=>String(c.id)===String(id))||null
const codeOf=c=>String(c?.name||'').split(':')[0].trim()
const titleOf=c=>String(c?.name||'').split(':').slice(1).join(':').trim()
const nameOf=(code,title)=>String(code).trim()+(String(title||'').trim()?': '+String(title).trim():'')
const known=text=>{const r=S.subjects.resolve(text);return['exact','alias'].includes(r.match)?r.id:undefined}
const subjectOf=c=>c.subjectId||known(codeOf(c))
const dot=(code,sid)=>'<i class="f06-dot" style="background:'+esc(S.subjects.get(sid)?.color||S.subjects.color(code))+'" aria-hidden="true"></i>'
const slotName=(name,wd,time)=>name+' on '+DAYS[wd]+(time?' '+time:'')
const className=c=>slotName(course(c.courseId)?codeOf(course(c.courseId)):codeOf({name:c.name}),S.parseDay(c.date).getDay(),c.time)
const planName=p=>'Planned absence '+(p.from===p.to?'on '+day(p.from):'from '+day(p.from)+' to '+day(p.to))
const extraName=(id,date)=>'Extra '+(course(id)?codeOf(course(id))+' ':'')+'class on '+day(date)
const defaultGoal=()=>num(attendanceState.defaultGoal)||75
const goalOf=c=>Number.isFinite(parseFloat(c.goal))?parseFloat(c.goal):defaultGoal()
const heldBy=type=>type==='cancelled'?0:1
const dutyRows=c=>(c.history||[]).filter(h=>h.type==='duty')
const numbers=c=>{
 const present=num(c.currentPresent??c.present),H=num(c.currentTotal??c.total),duty=dutyRows(c).length
 return{present,duty,P:present+duty,H,pct:H?100*(present+duty)/H:null}
}
// Counts that came from typing or a portal sync, with every stored mark taken out.
const startOf=c=>{const n=numbers(c),rows=c.history||[];return{present:n.present-rows.filter(h=>h.type==='present').length,held:n.H-sum(rows.map(h=>heldBy(h.type)))}}

// ---------- Budget ----------

const percent=(p,h)=>h?100*p/h:null
const budget=(p,h,left,goal)=>Math.floor((100*(p+left)-goal*(h+left))/100+1e-9)
const recovery=(p,h,goal)=>100*p>=goal*h-1e-9?0:goal>=100?Infinity:Math.ceil((goal*h-100*p)/(100-goal)-1e-9)
// Two decimals appear only where one would round up to the goal.
const pctText=(v,goal=0)=>v==null?'No classes yet':(+v.toFixed(1)>=goal&&v<goal-1e-9?(Math.floor(v*100)/100).toFixed(2):v.toFixed(1))+'%'

// ---------- Changing the record ----------

const mine=new Set(),stamp=e=>e.at+'|'+e.label
const sound=c=>{const n=numbers(c);return n.present>=0&&n.P<=n.H}
// Works on a copy, so a refused change leaves nothing half written.
function commit(label,fn,options){
 let refused=''
 const out=S.undo.run(label,()=>{
  /** @type {any} */
  const next=structuredClone(attendanceState)
  refused=fn(next)||''
  if(!refused&&next.subjects.some(c=>!sound(c)&&(!course(c.id)||sound(course(c.id)))))refused='The counts leave no room for this change. Sync with your portal numbers first.'
  if(refused)return
  attendanceState=next
  saveAttendanceState()
  // Inside an inline edit this text replaces the plain field name in the notice.
  showToast(label,'success')
 },options)
 if(refused)showToast(refused,'warning')
 const last=S.undo.list()[0]
 if(out.ok&&last?.label===label)mine.add(stamp(last))
 queue()
 return refused?{...out,ok:false,problem:refused}:out
}
// `total` is classes held plus the typed upcoming count. The Hub and push client read these fields.
function settle(c){
 if(c.currentPresent===undefined||c.currentTotal===undefined){c.currentPresent=num(c.present);c.currentTotal=num(c.total);c.futureTotal=0}
 c.history??=[]
 c.futureTotal=Math.max(0,num(c.futureTotal))
 c.present=c.currentPresent
 c.total=c.currentTotal+c.futureTotal
}
const facts=x=>Object.fromEntries(['day','slot','blockId','time','kind'].filter(k=>x[k]!=null&&x[k]!=='').map(k=>[k,x[k]]))
function putMark(s,c,type,x={}){
 settle(c)
 for(let i=0;i<(x.units||1);i++){
  const fut=c.futureTotal>0?1:0
  c.futureTotal-=fut
  c.currentPresent+=type==='present'?1:0
  c.currentTotal+=heldBy(type)
  c.history.push({id:S.uid('ah-'),date:new Date().toISOString(),type,viaTimetable:!!x.day,fut,...facts(x),...(x.pending&&{dutyPending:true})})
 }
 if(x.day){
  s.dayLog??={}
  const log=s.dayLog[x.day]??={at:Date.now(),classes:[]}
  const{day,...rest}=facts(x)
  log.classes.push({id:S.uid('dc-'),subjectId:c.id,type,...rest,...(x.pending&&{dutyPending:true})})
 }
 settle(c)
}
const near=(h,log)=>Math.abs(new Date(h.date).getTime()-new Date(log?.at).getTime())<3e5
// Old marks have no day, so they are found by result and time.
function rowsFor(c,day,rec,log){
 const own=c.history.filter(h=>h.day===day&&(rec.blockId&&h.blockId?h.blockId===rec.blockId:h.slot===rec.slot))
 if(own.length)return own
 const old=c.history.find(h=>!h.day&&!h.synced&&h.type===rec.type&&near(h,log))
 return old?[old]:[]
}
function recFor(s,c,h){
 if(h.day)return(s.dayLog?.[h.day]?.classes||[]).map(rec=>({day:h.day,rec})).find(({rec})=>rec.subjectId===c.id&&(h.blockId&&rec.blockId?h.blockId===rec.blockId:h.slot===rec.slot))||null
 if(h.synced)return null
 for(const[day,log]of Object.entries(s.dayLog||{}))if(near(h,log)){const rec=log.classes?.find(r=>r.subjectId===c.id&&r.type===h.type);if(rec)return{day,rec}}
 return null
}
function retype(row,type,approved){
 if(row.type!==type){
  if(approved)row.dutyApprovedAt=Date.now()
  else row.corrections=[...(row.corrections||[]),{at:Date.now(),was:row.type}]
  row.was=row.type;row.changedAt=new Date().toISOString();row.type=type
 }
 delete row.dutyPending
}
// Keeps counts, history and the day record in step. With counts off, only the records change.
function correct(s,c,rows,rec,type,{approved=false,counts=true}={}){
 settle(c)
 for(const h of rows){
  if(counts){c.currentPresent+=(type==='present'?1:0)-(h.type==='present'?1:0);c.currentTotal+=heldBy(type)-heldBy(h.type)}
  retype(h,type,approved)
 }
 if(rec)retype(rec,type,approved)
 settle(c)
}
function dropRows(c,rows){
 settle(c)
 for(const h of rows){
  c.currentPresent-=h.type==='present'?1:0
  c.currentTotal-=heldBy(h.type)
  c.futureTotal+=h.fut?1:0
 }
 c.history=c.history.filter(h=>!rows.includes(h))
 settle(c)
}
function dropRec(s,day,rec){
 const log=s.dayLog?.[day];if(!log)return
 log.classes=log.classes.filter(r=>r!==rec)
 if(!log.classes.length)delete s.dayLog[day]
}
// A day mark whose history row is missing gets one back before it changes.
function adopt(c,day,rec,log){
 const rows=rowsFor(c,day,rec,log);if(rows.length)return rows
 const row={id:S.uid('ah-'),date:new Date(log?.at||Date.now()).toISOString(),type:rec.type,viaTimetable:true,fut:0,...facts({...rec,day})}
 c.history.push(row)
 return[row]
}

// ---------- Classes on a date ----------

const prefs=()=>attendanceState.blockPrefs||{}
const oldRows=wd=>(attendanceState.timetable?.[wd]||[]).map((e,i)=>{const x=e&&typeof e==='object'?e:{id:e};return{...x,slot:x.slot??i,index:i,course:course(x.id)}}).filter(x=>x.course)
const usesOld=wd=>!attendanceState.useSchedule?.[wd]&&oldRows(wd).some(x=>!x.course.archived)
const isClass=b=>(b?.kind||b?.type)==='class'
const scheduled=wd=>P.weekly(wd).filter(isClass)

// ---------- The link to Schedule ----------

// A course uses Schedule classes only while its link is on. An empty link means the student has not chosen yet.
const linkOf=c=>c.scheduleLink||(attendanceState.scheduleLinkV?'':'on')
const linked=c=>linkOf(c)==='on'
const fits=(c,b)=>{const hit=S.subjects.resolve(b.activity),sid=b.subjectId||hit.match==='exact'&&hit.id,code=clean(String(b.activity||'').split(':')[0]);return!!sid&&subjectOf(c)===sid||!!code&&clean(codeOf(c))===code}
/** @returns {{id?: any, ask?: any[], ignored?: boolean, apart?: any[], gone?: any[]}} */
function courseFor(b){
 const pref=prefs()[b.id]
 if(pref?.tracked===false)return{ignored:true}
 const chosen=pref?.courseId!=null&&course(pref.courseId)
 if(chosen&&!chosen.archived)return linked(chosen)?{id:chosen.id}:{apart:[chosen]}
 const list=courses().filter(c=>fits(c,b)),on=list.filter(linked)
 return on.length>1?{ask:on}:on.length?{id:on[0].id}:list.length?{apart:list}:gone(b,pref)
}
// Archived courses that would take this class, so the page offers them back in place of a second course.
const gone=(b,pref)=>{
 const own=pref?.courseId!=null&&course(pref.courseId),list=own?[own]:courses(true).filter(c=>c.archived&&fits(c,b))
 return list.length?{gone:list}:{}
}
/** @returns {{b: any, w: number, date?: string}[]} */
const allClasses=()=>cached('classes',()=>[...DAYS.flatMap((_,w)=>scheduled(w).map(b=>({b,w}))),
 ...Object.entries(S.read('study_schedule_dates_v1',{})?.days||{}).flatMap(([date,x])=>date>=today()?(x?.blocks||[]).filter(isClass).map(b=>({b,w:S.parseDay(date).getDay(),date})):[])])
// The Schedule classes a course takes, or would take once it is linked.
const matches=c=>allClasses().filter(({b})=>{const p=prefs()[b.id],own=p?.courseId!=null&&course(p.courseId);return p?.tracked!==false&&(own&&!own.archived?own.id===c.id:fits(c,b))})
const undecided=c=>!linkOf(c)&&matches(c).length>0
const weekText=c=>{const n=matches(c).filter(x=>!x.date).length;return n?plural(n,'class','classes')+' a week':'no weekly classes'}
const setLink=(id,on)=>{
 const c=course(id),was=linked(c)
 commit(codeOf(c)+(on?' linked to Schedule':was?' unlinked from Schedule':' kept separate from Schedule'),s=>{course(id,s).scheduleLink=on?'on':'off'},was&&!on?{message:codeOf(c)+' unlinked from Schedule. Its marks stay'}:undefined)
 land('[data-expand="'+CSS.escape(String(id))+'"]')
}
const HELP='attendance:link-help'
const helpText='Schedule holds your week. Attendance holds what happened. A linked course brings its Schedule classes here to mark, and they set how many you can still miss. Nothing counts until you confirm it, and unlinking keeps every mark.'
/** @returns {any[]} */
function expected(date){
 const d=P.on(date),wd=d.classWeekday,out=[]
 const push=(b,who,source)=>{
  const pref=prefs()[b.id]||{},lab=b.classType==='P'||b.end-b.start>=100,baseUnits=b.end!=null&&b.start!=null&&b.end-b.start>=100?Math.max(2,Math.round((b.end-b.start)/60)):1
  out.push({id:b.id,date,blockId:b.id,slot:b.slotNo,time:b.start==null?'':P.clock(b.start),start:b.start,end:b.end,room:b.room||'',kind:b.classType||'',title:b.title||'',name:String(b.activity||''),subjectId:b.subjectId,
   source,courseId:who.id,ask:who.ask,apart:who.apart,gone:who.gone,ignored:!!who.ignored,units:pref.units||baseUnits,baseUnits,sureUnits:!!pref.units,lab,cancelled:!!b.cancelled,skipped:b.state==='skipped'&&!b.cancelled,suspended:b.suspended?b.suspendedBy||'Off':''})
 }
 if(usesOld(wd)){
  const on=P.term.current()?.overrides||[]
  for(const x of oldRows(wd))if(!x.course.archived){
   const id='old-'+wd+'-'+x.slot,start=P.mins(x.time)
   push({id,slotNo:x.slot,start,end:null,room:x.room,classType:x.kind,activity:codeOf(x.course),subjectId:subjectOf(x.course),suspended:d.kind!=='normal'&&!on.some(o=>o.date===date&&o.blockId===id),suspendedBy:d.label},{id:x.course.id},'old')
  }
 }else for(const b of d.blocks)if(b.kind==='class'&&b.origin!=='makeup')push(b,courseFor(b),'schedule')
 for(const b of d.blocks)if(b.origin==='makeup'&&!course(b.courseId)?.archived)push(b,{id:b.courseId},'makeup')
 return out.sort((a,b)=>(a.start??-1)-(b.start??-1)||(a.slot??0)-(b.slot??0))
}
// Pairs each class with its mark. A mark keeps its own course after the timetable changes.
/** @returns {any[]} */
function dayOf(date){
 const log=attendanceState.dayLog?.[date],free=new Set((log?.classes||[]).filter(r=>course(r.subjectId))),list=expected(date),pair=new Map()
 const match=test=>{for(const c of list)if(!pair.has(c)){const r=[...free].find(r=>test(c,r));if(r){pair.set(c,r);free.delete(r)}}}
 match((c,r)=>r.blockId&&r.blockId===c.blockId)
 match((c,r)=>!r.blockId&&r.slot!=null&&r.slot===c.slot&&(c.source!=='old'||r.subjectId===c.courseId))
 const extra=r=>r.slot>=EXTRA_SLOT
 match((c,r)=>c.courseId===r.subjectId&&!extra(r)&&c.source!=='makeup'&&!!r.time&&r.time===c.time)
 match((c,r)=>c.courseId===r.subjectId&&!extra(r)&&c.source!=='makeup')
 const rows=list.map(c=>{const mark=pair.get(c);return mark?{...c,mark,courseId:mark.subjectId,ask:undefined,apart:undefined,gone:undefined,ignored:false,suspended:''}:c}).filter(c=>!c.apart)
 for(const r of free)rows.push({id:'dc-'+(r.id||r.slot),date,blockId:r.blockId,slot:r.slot,time:r.time||'',start:P.mins(r.time),end:null,room:'',kind:r.kind||'',title:'',name:codeOf(course(r.subjectId)),source:'mark',courseId:r.subjectId,mark:r,units:1,suspended:''})
 return rows.sort((a,b)=>(a.start??-1)-(b.start??-1)||(a.slot??0)-(b.slot??0))
}
const open=c=>!c.mark&&!c.ignored&&!c.suspended&&(c.courseId!=null||c.ask)
const waiting=c=>open(c)&&!c.cancelled
const madeOn=c=>+c.id>1e12&&+c.id<Date.now()+DAY_MS?localDate(new Date(+c.id)):''
const DAY_MS=864e5
const lastSync=id=>(attendanceState.syncs||[]).filter(x=>String(x.courseId)===String(id)).sort((a,b)=>a.at<b.at?1:-1)[0]||null
// Typed numbers and portal syncs already hold earlier classes, so those are not asked for again.
const coveredBefore=id=>{const c=course(id),s=lastSync(id);return[c?madeOn(c):'',s?localDate(new Date(s.at)):''].sort().at(-1)}
const isCovered=c=>c.courseId!=null&&c.date<coveredBefore(c.courseId)
let memo={key:'',value:/** @type {any} */(null)}
const cached=(name,fn)=>{
 const key=S.version()+'|'+today();if(memo.key!==key)memo={key,value:{}}
 return memo.value[name]??=fn()
}
/** @returns {{date: string, list: any[]}[]} */
const pastDays=()=>cached('past',()=>{
 const from=[P.addDays(today(),-LOOK_BACK),attendanceState.unmarkedFrom||''].sort().at(-1),out=[]
 for(let d=from;d<today();d=P.addDays(d,1)){const list=dayOf(d).filter(c=>waiting(c)&&!isCovered(c));if(list.length)out.push({date:d,list})}
 return out.reverse()
})
/** @returns {any[]} */
const plans=()=>attendanceState.plans||[]
const planFor=(date,blockId)=>plans().find(p=>date>=p.from&&date<=p.to&&(!p.blockIds?.length||p.blockIds.includes(blockId))&&!p.except?.includes(date+'~'+blockId))||null
/** @returns {any[]} */
const classesFrom=(from,to)=>{const out=[];for(let d=from;d<=to;d=P.addDays(d,1))for(const c of dayOf(d))if(waiting(c)&&c.courseId!=null)out.push(c);return out}
const comingUp=()=>cached('coming',()=>{const t=P.term.current();return classesFrom(today(),t&&t.end>today()?t.end:P.addDays(today(),t?0:27))})
/** @returns {any[]} */
const left=id=>{const t=P.term.current();return t&&t.end<today()?[]:comingUp().filter(c=>String(c.courseId)===String(id))}
const day=(key,o)=>ui.date(key,o),short=key=>ui.date(key,{day:'numeric',month:'short'})

// What a course can still miss, in numbers and in one line.
function outlook(c,goal=goalOf(c)){
 const n=numbers(c),t=P.term.current(),list=left(c.id),typed=num(c.futureTotal)>0
 const R=typed?num(c.futureTotal):!t?null:t.end<today()?0:list.length?sum(list.map(x=>x.units)):null
 const need=recovery(n.P,n.H,goal),planned=sum(list.filter(x=>planFor(x.date,x.blockId)).map(x=>x.units))
 const o={...n,goal,R,source:typed?'typed':R==null?'none':'schedule',need,planned,misses:0,best:R==null?null:percent(n.P+R,n.H+R),risk:false,below:false,text:'',more:'',by:t&&!typed?' by '+short(t.end):''}
 const below=n.pct!=null&&n.pct<goal-1e-9
 if(R==null){
  o.misses=n.H?Math.max(0,goal?Math.floor(100*n.P/goal-n.H+1e-9):0):0
  o.text=!n.H?'No classes yet':need===Infinity?goal+'% not reachable after a miss':need?'Attend the next '+need+' to reach '+goal+'%':o.misses?'Can miss the next '+o.misses+' and stay at '+goal+'%':'The next miss drops it below '+goal+'%'
  o.risk=below||n.H>=3&&o.misses<=1
 }else{
  const b=o.misses=budget(n.P,n.H,R,goal)
  o.more=b>0&&b<R?', if you attend the other '+(R-b):''
  o.text=b<0?goal+'% not reachable. Best possible '+pctText(o.best,goal):!R?n.H?'No classes left. Final '+pctText(n.pct,goal):'No classes yet':b>=R?'Can miss all '+R+' left'+o.by:b===0?'Attend all '+R+' left'+o.by:'Can miss '+b+' of '+R+' left'+o.by+o.more
  o.risk=below||b<=1&&b<R
 }
 o.below=below
 return o
}
const riskKey=id=>'attendance:'+id
const quietRisk=id=>S.links.dismissed(riskKey(id))
// Classes the goal depends on. A course at its limit needs every class outside a plan.
const needed=c=>{
 const o=outlook(c);if(!o.H||o.R===0)return[]
 const list=left(c.id).filter(x=>!planFor(x.date,x.blockId))
 return o.R!=null&&o.misses-o.planned<=0?list:o.below?list.slice(0,Math.min(o.need,list.length)):[]
}

// ---------- Actions on the record ----------

let lastId=0
const newId=()=>lastId=Math.max(Date.now(),lastId+1,...courses(true).map(c=>num(c.id)+1).filter(n=>n<Date.now()+DAY_MS))
const makeCourse=({code,title='',present=0,held=0,goal,subjectId,link=''})=>{
 const id=newId(),sid=subjectId||known(code)
 return{id,name:nameOf(code,title),present:+present,total:+held,goal:goal??defaultGoal(),currentPresent:+present,currentTotal:+held,futureTotal:0,history:[],...(sid&&{subjectId:sid}),...(link&&{scheduleLink:link})}
}
const addCourses=list=>commit(list.length===1?codeOf({name:list[0].code})+' tracked':list.length+' courses tracked',s=>{s.subjects.push(...list.map(makeCourse))})
const marking=(c,type)=>({day:c.date,slot:c.slot,blockId:c.blockId,time:c.time,kind:c.kind,units:c.units,pending:type==='absent'&&planFor(c.date,c.blockId)?.reason==='Duty leave'})
function saveMarks(list,label){
 return commit(label,s=>{for(const{cls,type}of list){const c=course(cls.courseId,s);if(c)putMark(s,c,type,marking(cls,type))}})
}
function correctRow(date,rec,type,options={}){
 const c=course(rec.subjectId)
 return commit(codeOf(c)+(options.approved?' duty leave approved':' corrected to '+WORD[type].toLowerCase()),s=>{
  const log=s.dayLog[date],r=log.classes.find(x=>x.id===rec.id),own=course(rec.subjectId,s)
  if(r)correct(s,own,adopt(own,date,r,log),r,type,options)
 })
}
function correctHistory(id,rowId,type,options={}){
 const c=course(id)
 return commit(codeOf(c)+(options.approved?' duty leave approved':' corrected to '+WORD[type].toLowerCase()),s=>{
  const own=course(id,s),h=own.history.find(x=>x.id===rowId),hit=recFor(s,own,h)
  correct(s,own,hit?rowsFor(own,hit.day,hit.rec,s.dayLog[hit.day]):[h],hit?.rec,type,options)
 })
}
function removeHistory(id,rowId){
 const row=course(id).history.find(x=>x.id===rowId)
 return commit(codeOf(course(id))+' mark on '+day(row.day||localDate(new Date(row.date)))+' removed',s=>{
  const own=course(id,s),h=own.history.find(x=>x.id===rowId),hit=recFor(s,own,h)
  dropRows(own,hit?rowsFor(own,hit.day,hit.rec,s.dayLog[hit.day]):[h])
  if(hit)dropRec(s,hit.day,hit.rec)
 })
}
function undoMarks(date,recs=attendanceState.dayLog?.[date]?.classes||[]){
 const ids=recs.map(r=>r.id)
 return commit((recs.length===1?codeOf(course(recs[0].subjectId)||{name:'1 class'}):plural(recs.length,'class','classes'))+' unmarked on '+day(date),s=>{
  const log=s.dayLog?.[date];if(!log)return
  for(const r of log.classes.filter(r=>ids.includes(r.id))){const c=course(r.subjectId,s);if(c){settle(c);dropRows(c,rowsFor(c,date,r,log))}dropRec(s,date,r)}
 })
}
const denyPending=(id,rowId)=>commit(codeOf(course(id))+' stays absent',s=>{const own=course(id,s),h=own.history.find(x=>x.id===rowId),hit=recFor(s,own,h);for(const r of hit?rowsFor(own,hit.day,hit.rec,s.dayLog[hit.day]):[h])delete r.dutyPending;if(hit)delete hit.rec.dutyPending})
const prefer=(s,blockId,change)=>{s.blockPrefs={...s.blockPrefs,[blockId]:{tracked:true,units:s.blockPrefs?.[blockId]?.units,...s.blockPrefs?.[blockId],...change}}}
const setPref=(blockId,change,label)=>commit(label,s=>prefer(s,blockId,change))
const ignoreClass=c=>setPref(c.blockId,{tracked:false},className(c)+' ignored every week')
// Choosing a course for a class also links that course.
function pickCourse(c,id){
 const own=course(id)
 commit([codeOf(own),titleOf(own)].filter(Boolean).join(' ')+' takes '+slotName('the class',S.parseDay(c.date).getDay(),c.time),s=>{prefer(s,c.blockId,{courseId:own.id});course(id,s).scheduleLink='on'})
 land('.f06-class[data-id="'+CSS.escape(c.id)+'"]')
}
function addExtra(s,{courseId,date,time='',kind='',room=''}){
 s.makeups??={};s.makeupSeq=Math.max(num(s.makeupSeq),0)+1
 const slot=EXTRA_SLOT+s.makeupSeq
 ;(s.makeups[date]??=[]).push({id:course(courseId,s).id,slot,time,kind,room})
 return{date,slot,blockId:'mk-'+slot,time,kind,units:1}
}
const removeExtra=(date,slot)=>commit(extraName(attendanceState.makeups?.[date]?.find(e=>e.slot===slot)?.id,date)+' removed',s=>{s.makeups[date]=(s.makeups[date]||[]).filter(e=>e.slot!==slot);if(!s.makeups[date].length)delete s.makeups[date]})
const editCourse=(id,label,fn,options)=>commit(codeOf(course(id))+' '+label,s=>{const c=course(id,s);settle(c);const problem=fn(c);settle(c);return problem},options)
// Slot numbers are fixed before the first edit, so later marks keep their class.
function editOld(wd,label,fn){
 return commit(label,s=>{
  s.timetable??={}
  const rows=(s.timetable[wd]||[]).map((e,i)=>({...(e&&typeof e==='object'?e:{id:e}),slot:e?.slot??i}))
  const used=Object.entries(s.dayLog||{}).filter(([d])=>S.parseDay(d).getDay()===+wd).flatMap(([,l])=>l.classes||[]).map(r=>num(r.slot)).filter(n=>n<10000)
  s.timetable[wd]=fn(rows,Math.max(-1,...rows.map(r=>r.slot),...used)+1)
 })
}
function savePlan(plan){
 const id=plan.id||S.uid('ap-')
 return commit(planName(plan)+(plan.id?' changed':' saved'),s=>{
  const old=(s.plans||[]).find(p=>p.id===id),next={createdAt:new Date().toISOString(),blockIds:[],...old,...plan,id}
  s.plans=old?s.plans.map(p=>p.id===id?next:p):[...(s.plans||[]),next]
 })
}
// Portal numbers replace the counts. Marks stay, and the numbers before are kept in the record.
function applySync(list){
 return commit(list.length===1?codeOf(course(list[0].id))+' synced':list.length+' courses synced',s=>{
  for(const{id,present,held,duty,absent=[]}of list){
   const c=course(id,s);settle(c)
   const n=numbers(c);let gap=duty-n.duty
   for(const h of c.history.filter(h=>absent.includes(h.id))){correct(s,c,[h],recFor(s,c,h)?.rec,'absent',{counts:false});gap++}
   for(let i=c.history.length-1;i>=0&&gap<0;i--)if(c.history[i].type==='duty'&&c.history[i].synced){c.history.splice(i,1);gap++}
   if(gap<0)return'Choose which duty leave to change to Absent'
   for(;gap>0;gap--)c.history.push({id:S.uid('ah-'),date:new Date().toISOString(),type:'duty',synced:true,fut:0})
   c.currentPresent=present;c.currentTotal=held
   settle(c)
   s.syncs=[...(s.syncs||[]),{id:S.uid('as-'),courseId:c.id,at:new Date().toISOString(),was:{present:n.present,held:n.H,duty:n.duty},now:{present,held,duty}}]
  }
 })
}
// ---------- Check-in ----------

const view={date:'',draft:/** @type {any} */({}),open:new Set(),all:new Set(),picks:/** @type {any} */({})}
const shown=()=>view.date&&view.date<today()?view.date:today()
const goDay=date=>{view.date=date>=today()?'':date;draw()}
// Focus stays on the arrow that was pressed. When it is gone, the other arrow takes it, and a day chip leads to the day it opened.
function stepDay(date,b){
 const box=panel?.root||host,chip=b.matches('.f06-chip'),id=b.id
 goDay(date)
 const to=box.querySelector(chip?'.f06-day h3':'#'+(id&&box.querySelector('#'+CSS.escape(id))?id:panel?'f06-prev-sheet':'f06-prev'))
 if(to instanceof HTMLElement)to.focus({preventScroll:true})
 if(!chip)ui.say(box.querySelector('.f06-day h3').textContent)
}
const prefill=()=>attendanceState.prefill!==false
// The result a class starts with. The student sees it hatched, and only Confirm saves it.
function proposal(c){
 const own=view.draft[c.date]?.[c.id];if(own!==undefined)return{type:own,why:own?'Chosen, not saved':''}
 if(c.ask||!open(c)||c.skipped||!prefill())return{type:'',why:c.skipped?'Skipped in Schedule':''}
 if(c.cancelled)return{type:'cancelled',why:'Cancelled in Schedule'}
 const plan=planFor(c.date,c.blockId)
 return plan?{type:'absent',why:plan.reason==='Duty leave'?'Planned duty leave':'Planned absence'}:{type:'present',why:'Proposed'}
}
const ready=rows=>rows.filter(open).filter(c=>c.courseId!=null).map(cls=>({cls,type:proposal(cls).type})).filter(x=>x.type)
const tally=types=>TYPES.map(([t,w])=>[types.filter(x=>x===t).length,w.toLowerCase()]).filter(x=>x[0]).map(x=>x.join(' ')).join(', ')
// "SKYTEST and PHY110 present, MTH401 absent". A course with two classes shows how many.
const spoken=list=>TYPES.map(([t,w])=>{
 const n=new Map();for(const x of list)if(x.type===t){const code=codeOf(course(x.cls.courseId));n.set(code,(n.get(code)||0)+1)}
 const all=[...n].map(([code,k])=>code+(k>1?' ('+k+')':'')),names=all.length>4?[...all.slice(0,3),all.length-3+' more']:all
 return names.length?[names.slice(0,-1).join(', '),names.at(-1)].filter(Boolean).join(' and ')+' '+w.toLowerCase():''
}).filter(Boolean).join(', ')
function choose(id,type){
 const date=shown(),c=dayOf(date).find(x=>x.id===id);if(!c||c.suspended)return
 if(c.mark)return c.mark.type===type?null:correctRow(date,c.mark,type)
 if(c.courseId==null)return
 const d=view.draft[date]??={},now=proposal(c)
 d[id]=now.type===type&&now.why==='Chosen, not saved'?'':type
 draw()
}
function confirmRows(list){
 if(!list.length)return
 const date=list[0].cls.date
 const out=saveMarks(list,(date===today()?'Today':day(date))+' saved. '+spoken(list))
 if(out.ok){for(const{cls}of list)delete view.draft[date]?.[cls.id];if(panel&&!dayOf(date).some(waiting))panel.sheet.close();draw()}
}
const confirmDay=()=>confirmRows(ready(dayOf(shown())))
const segs=(now,saved,label)=>'<div class="f06-set" role="group" aria-label="'+esc(label)+'">'+TYPES.map(([t,w])=>'<button type="button" data-set="'+t+'" aria-pressed="'+(now===t)+'" class="'+t+(now===t?saved?' saved':' draft':'')+'">'+w+'</button>').join('')+'</div>'
// Menu button, drawn as the app's three dots.
const more=a=>K.button('',{kind:'quiet',small:true,attrs:{...a,'aria-haspopup':'menu'}}).replace('></button>','>⋯</button>')
const unitText=c=>'Counts as '+plural(c.units,'class','classes')
function classRow(c){
 const own=course(c.courseId),code=own?codeOf(own):c.name,p=c.mark?{type:c.mark.type,why:''}:proposal(c)
 const title=c.title&&clean(c.title)!==clean(code)?c.title:own?titleOf(own):S.subjects.get(c.subjectId)?.name||''
 const tags=[c.mark?c.mark.dutyPending?K.badge('Duty leave pending','auto'):c.mark.corrections?.length?K.badge('Corrected'):'':p.why?'<span class="f06-why">'+esc(p.why)+'</span>':'',c.source==='makeup'?K.badge('Extra class'):''].join('')
 const units=(c.lab||c.sureUnits)&&!c.mark&&c.courseId!=null?'<button type="button" class="st-link" data-units="'+esc(c.id)+'">'+unitText(c)+'</button>':''
 const side=c.suspended?K.button('Class is on',{small:true,attrs:{'data-ison':c.blockId}})
  :c.ask?'<div class="f06-ask"><span>Which course is this?</span>'+c.ask.map(x=>K.button(titleOf(x)?codeOf(x)+' '+titleOf(x):codeOf(x),{small:true,attrs:{'data-which':c.blockId,'data-course':x.id}})).join('')+'</div>'
  :c.gone?'<div class="f06-ask"><span>Archived</span>'+c.gone.map(x=>K.button(c.gone.length>1?'Restore '+(titleOf(x)||codeOf(x)):'Restore',{small:true,attrs:{'data-bringback':x.id,'aria-label':'Restore '+x.name}})).join('')+K.button('Ignore',{small:true,kind:'quiet',attrs:{'data-ignore':c.blockId}})+'</div>'
  :c.courseId==null?'<div class="f06-ask"><span>Not tracked</span>'+K.button('Track',{small:true,attrs:{'data-trackone':c.blockId}})+K.button('Ignore',{small:true,kind:'quiet',attrs:{'data-ignore':c.blockId}})+'</div>'
  :segs(p.type,!!c.mark,code+(c.time?' at '+c.time:''))
 return'<li class="f06-class'+(c.mark?' marked':open(c)&&p.type?' proposed':'')+'" data-id="'+esc(c.id)+'" tabindex="0" aria-label="'+esc([code,c.time,c.mark?WORD[c.mark.type]:p.type?WORD[p.type]+', not saved':'Not marked'].filter(Boolean).join(', '))+'">'+
  '<time class="fx-num">'+esc(c.time||'No time')+'</time><div class="grow"><span class="title">'+dot(own?codeOf(own):c.name,own?subjectOf(own):c.subjectId)+esc(code)+(title?' <span class="f06-title">'+esc(title)+'</span>':'')+'</span><span class="fx-meta">'+[kindWord(c.kind),c.room].filter(Boolean).map(x=>'<span>'+esc(x)+'</span>').join('')+tags+units+'</span></div>'+
  (c.courseId!=null&&!c.suspended?more({'data-classmore':c.id,'aria-label':'More for '+code+(c.time?' at '+c.time:'')}):'<span></span>')+side+'</li>'
}
function checkIn(at=''){
 const date=shown(),info=P.on(date),rows=dayOf(date).filter(c=>!c.ignored),active=rows.filter(c=>!c.suspended),off=rows.filter(c=>c.suspended)
 const todo=active.filter(open),list=ready(active),done=active.filter(c=>c.mark),old=date<today()
 const apart=courses().filter(c=>undecided(c)&&expected(date).some(x=>x.apart?.includes(c)))
 const blank=todo.filter(c=>c.courseId!=null).length-list.length,past=pastDays().filter(d=>d.date!==date),sync=rows.map(c=>c.courseId!=null&&date<=(lastSync(c.courseId)?localDate(new Date(lastSync(c.courseId).at)):'')&&open(c)).some(Boolean)
 const holiday=info.kind!=='normal'?(info.kind==='holiday'?'Holiday, ':info.kind==='exam'?'Exam days, ':'')+info.label:''
 const nav='<div class="f06-day">'+K.button('',{kind:'quiet',small:true,iconName:'chevron-right',attrs:{id:'f06-prev'+at,'data-day':P.addDays(date,-1),'aria-label':'Previous day'}}).replace('fx-btn','fx-btn f06-flip')+'<h3 tabindex="-1">'+(old?'':'Today, ')+esc(day(date))+'</h3>'+(old?K.button('',{kind:'quiet',small:true,iconName:'chevron-right',attrs:{id:'f06-next'+at,'data-day':P.addDays(date,1),'aria-label':'Next day'}})+K.button('Today',{small:true,attrs:{'data-day':today()}}):'')+'</div>'
 const source=active.some(c=>c.source==='schedule')?'<span class="fx-note">From schedule</span>':active.some(c=>c.source==='old')?'<span class="fx-note">From the old attendance timetable</span>':''
 const strips=(past.length?'<div class="f06-strip"><span>Not marked yet</span>'+past.slice(0,4).map(d=>K.chip('',{attrs:{'data-day':d.date},html:esc(day(d.date))+' <b>'+d.list.length+' unmarked</b>'}).replace('fx-chip ','fx-chip f06-chip')).join('')+(past.length>4?'<span class="fx-note">and '+plural(past.length-4,'more day','more days')+'</span>':'')+'<button type="button" class="st-link" data-do="clearpast">Stop asking about these</button></div>':'')+
  pendingLeave().map(x=>'<div class="f06-strip"><span>'+esc(codeOf(x.c))+(x.h.day?', '+esc(day(x.h.day)):'')+' <b>Duty leave pending</b></span>'+K.button('Approved',{small:true,attrs:{'data-approve':x.c.id+'|'+x.h.id}})+K.button('Not approved',{small:true,kind:'quiet',attrs:{'data-deny':x.c.id+'|'+x.h.id}})+'</div>').join('')+
  (apart.length?'<div class="f06-strip"><span>'+esc(apart.map(codeOf).join(', '))+(apart.length===1?' is':' are')+' in Schedule but not linked yet, so '+(apart.length===1?'its':'their')+' classes are left out.</span>'+K.button('Choose',{small:true,attrs:{'data-choose':apart[0].id}})+'</div>':'')+
  (handover().length?'<div class="f06-strip"><span>Your schedule also has classes for '+esc(handover().map(w=>DAYS[w].slice(0,3)).join(', '))+'.</span>'+K.button('Use schedule',{small:true,attrs:{'data-do':'useall'}})+'</div>':'')
 let body=''
 if(active.length)body='<ul class="f06-classes">'+active.map(classRow).join('')+'</ul>'
 else if(!off.length)body=K.empty(holiday||'No classes on '+day(date,{weekday:'short'}),K.button('Add an extra class',{small:true,iconName:'plus',attrs:{'data-do':'extra'}}),'calendar-check')
 if(off.length)body+='<p class="f06-off">'+esc(holiday||'Off')+'</p><ul class="f06-classes off">'+off.map(classRow).join('')+'</ul>'
 const foot=list.length?'<div class="f06-confirm">'+K.button('Confirm '+tally(list.map(x=>x.type)),{kind:'primary',iconName:'check',attrs:{'data-do':'confirm'}})+(blank>0?'<span class="fx-note">'+blank+' left unmarked</span>':'')+'</div>'
  :todo.some(c=>c.courseId!=null)?'<p class="fx-note">Choose a result for each class, then confirm.</p>':''
 const saved=done.length?'<div class="f06-saved"><span><b>Saved</b> '+tally(done.map(c=>c.mark.type))+'</span><button type="button" class="st-link" data-do="undoday">Undo day</button></div>':''
 return'<section class="fx-panel f06-checkin" aria-label="Daily check-in"><header>'+nav+source+'</header>'+strips+body+(sync?'<p class="fx-note">Your last portal sync may already count this day.</p>':'')+saved+foot+(active.length?'<button type="button" class="st-link f06-extra" data-do="extra">Add an extra class</button>':'')+'</section>'
}
const pendingLeave=()=>courses().flatMap(c=>(c.history||[]).filter(h=>h.dutyPending).map(h=>({c,h})))
const handover=()=>[1,2,3,4,5,6,0].filter(w=>usesOld(w)&&scheduled(w).length)

// ---------- Course rows ----------

function path(c,o){
 const rows=(c.history||[]).filter(h=>!h.synced&&heldBy(h.type)).sort((a,b)=>(a.day||localDate(new Date(a.date)))<(b.day||localDate(new Date(b.date)))?-1:1).slice(-40)
 const ahead=Math.min(num(o.R),40),total=rows.length+ahead
 if(!total||!o.H&&!rows.length)return''
 let h=o.H-rows.length,p=o.P-rows.filter(x=>x.type!=='absent').length
 const pts=h>0?[[0,percent(p,h)]]:[]
 rows.forEach((x,i)=>{h++;if(x.type!=='absent')p++;pts.push([i+1,Math.max(0,Math.min(100,percent(p,h)))])})
 const next=[pts.at(-1)];for(let i=1;i<=ahead;i++)next.push([rows.length+i,percent(o.P+i,o.H+i)])
 const low=Math.max(0,Math.floor((Math.min(o.goal,...pts.concat(next).map(x=>x[1]))-8)/10)*10),x=n=>(n/total*600).toFixed(1),y=v=>((100-v)/(100-low)*84+4).toFixed(1)
 const line=(list,cls)=>list.length>1?'<polyline class="'+cls+'" points="'+list.map(q=>x(q[0])+','+y(q[1])).join(' ')+'"/>':''
 const w=Math.max(2,600/total-3),mark=(i,cls)=>'<rect class="'+cls+'" x="'+(+x(i)+1)+'" y="98" width="'+w.toFixed(1)+'" height="10"/>'
 return'<figure class="f06-path" role="img" aria-label="'+esc(codeOf(c)+' is at '+pctText(o.pct,o.goal)+' with a goal of '+o.goal+'%. '+(ahead?'Attending the next '+ahead+' takes it to '+pctText(next.at(-1)[1],o.goal)+'.':''))+'"><div><svg viewBox="0 0 600 112" preserveAspectRatio="none" aria-hidden="true"><defs><pattern id="f06h-'+esc(c.id)+'" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="5"/></pattern></defs>'+
  '<line class="goal" x1="0" x2="600" y1="'+y(o.goal)+'" y2="'+y(o.goal)+'"/>'+line(next,'next')+line(pts,'done')+rows.map((r,i)=>mark(i,r.type)).join('')+Array.from({length:ahead},(_,i)=>mark(rows.length+i,'ahead').replace('/>',' style="--hatch:url(#f06h-'+esc(c.id)+')"/>')).join('')+'</svg>'+
  '<span class="goalText" style="top:'+(+y(o.goal)/112*100).toFixed(1)+'%">Goal '+o.goal+'%</span></div><figcaption class="fx-note"><span>'+plural(rows.length,'recorded class','recorded classes')+'</span>'+(ahead?'<span>'+ahead+' ahead, if you attend all</span>':'')+'</figcaption></figure>'
}
const edit=(id,field,text,label)=>'<button type="button" class="f06-edit" data-edit="f06c:'+esc(id)+':'+field+'" aria-label="'+esc(label+', '+text)+'">'+esc(text)+'</button>'
const effect=o=>{
 if(!o.H||o.R===0)return''
 const p=percent(o.P,o.H+1)
 return'One miss now takes it to '+pctText(p,o.goal)+(o.R!=null&&o.misses>0?' and leaves '+(o.misses-1):'')
}
function historyRow(c,h){
 const when=h.day||localDate(new Date(h.date)),first=h.corrections?.[0]?.was||h.was
 return'<li class="fx-row" data-id="'+esc(h.id)+'"><div class="grow"><span class="title">'+esc(day(when))+(h.time?' <span class="fx-num">'+esc(h.time)+'</span>':'')+'</span><span class="fx-meta">'+(kindWord(h.kind)?'<span>'+kindWord(h.kind)+'</span>':'')+(h.synced?K.badge('From portal sync'):'')+(h.dutyPending?K.badge('Duty leave pending','auto'):'')+(h.dutyApprovedAt&&h.type==='duty'?K.badge('Approved'):'')+(h.corrections?.length||h.was&&!h.dutyApprovedAt?K.badge('Corrected')+'<span>was '+esc((WORD[first]||'').toLowerCase())+'</span>':'')+'</span></div>'+
  (h.type==='absent'?K.button(h.dutyPending?'Approved':'To duty leave',{small:true,kind:'quiet',attrs:{[h.dutyPending?'data-approve':'data-toduty']:c.id+'|'+h.id}}):'')+
  K.button(WORD[h.type]||h.type,{small:true,kind:'quiet',iconName:'ellipsis',attrs:{'data-hist':c.id+'|'+h.id,'aria-label':WORD[h.type]+' on '+day(when)+'. Change','aria-haspopup':'menu'}}).replace('fx-btn','fx-btn f06-result')+'</li>'
}
const extras=id=>Object.entries(attendanceState.makeups||{}).flatMap(([date,list])=>list.filter(e=>String(e.id)===String(id)).map(e=>({date,...e,marked:(attendanceState.dayLog?.[date]?.classes||[]).some(r=>r.slot===e.slot)}))).sort((a,b)=>a.date<b.date?1:-1)
const planLine=(p,at='')=>'<li class="fx-row" data-ref="plan'+at+':'+esc(p.id)+'"><div class="grow"><span class="title">'+esc(p.from===p.to?day(p.from):day(p.from)+' to '+day(p.to))+'</span><span class="fx-meta"><span>'+esc(p.reason||'Absent')+'</span>'+(p.note?'<span>'+esc(p.note)+'</span>':'')+'</span></div>'+K.button('Edit',{small:true,kind:'quiet',attrs:{'data-plan':p.id}})+K.button('Remove',{small:true,kind:'quiet',attrs:{'data-unplan':p.id}})+'</li>'
const planHits=(p,id)=>classesFrom(p.from<today()?today():p.from,p.to).some(c=>planFor(c.date,c.blockId)?.id===p.id&&(id==null||String(c.courseId)===String(id)))
function details(c,o){
 const start=startOf(c),rows=[...(c.history||[])].sort((a,b)=>(b.day||localDate(new Date(b.date))).localeCompare(a.day||localDate(new Date(a.date)))||new Date(b.date).getTime()-new Date(a.date).getTime()),all=view.all.has(String(c.id)),id=esc(c.id)
 const s=lastSync(c.id),made=extras(c.id),plan=plans().filter(p=>p.to>=today()&&planHits(p,c.id)),t=P.term.current()
 const off=t?t.holidays.filter(h=>h.end>=today()&&h.start<=t.end):[]
 const table=marksState?.attendanceTable||[],mark=table.length&&S.marksRules?.suggestAttendance?S.marksRules.suggestAttendance(o.pct??0,table,Infinity):null
 const link=linkOf(c),linkButton=(on,text)=>' <button type="button" class="st-link" data-link'+(on?'on':'off')+'="'+id+'">'+text+'</button>'
 const facts=[['So far',o.H?o.present+' attended, '+o.duty+' duty leave, '+(o.H-o.P)+' missed, '+o.H+' held':'No classes yet'],
  ['Schedule',link==='on'?'Linked to Schedule, '+weekText(c)+linkButton(false,'Unlink'):link?'Kept separate'+linkButton(true,'Link'):matches(c).length?'Not linked yet':'No '+esc(codeOf(c))+' classes in Schedule'],
  ['Code',edit(c.id,'code',codeOf(c),'Code')],['Title',edit(c.id,'title',titleOf(c)||'Add a title','Title')],
  ['Before these marks',start.held>=0&&start.present>=0&&start.present<=start.held?edit(c.id,'startPresent',String(start.present),'Attended before these marks')+' of '+edit(c.id,'startHeld',String(start.held),'Held before these marks'):'<span>Adjusted by the portal sync</span>'],
  ['Classes left',edit(c.id,'upcoming',o.source==='typed'?String(o.R):o.source==='schedule'?o.R+' from schedule':'Type a count','Classes left')+(o.source==='typed'?' '+K.badge('Entered')+' <button type="button" class="st-link" data-clearleft="'+id+'">Clear</button>':'')],
  ['Portal',s?'Synced '+esc(day(localDate(new Date(s.at))))+', '+s.now.present+' of '+s.now.held+(s.now.duty?' and '+s.now.duty+' duty':''):'Never synced']]
 return'<div class="f06-more">'+path(c,o)+(effect(o)?'<p class="fx-note">'+esc(effect(o))+'.'+(o.planned?' '+plural(o.planned,'planned absence','planned absences')+' would leave '+(o.R==null?'less room':Math.max(0,o.misses-o.planned))+'.':'')+'</p>':'')+
  '<div class="fx-actions">'+K.button('Sync',{small:true,attrs:{'data-sync':c.id}})+K.button('Show on schedule',{small:true,attrs:{'data-next':c.id}})+K.button('Add an extra class',{small:true,attrs:{'data-extrafor':c.id}})+K.button('Archive',{small:true,kind:'quiet',attrs:{'data-archive':c.id}})+K.button('Delete',{small:true,kind:'quiet danger',attrs:{'data-delete':c.id}})+'</div>'+
  '<div><h4>Goal</h4><div class="f06-ladder">'+[...new Set([75,80,85,90,o.goal])].sort((a,b)=>a-b).map(g=>{const x=outlook(c,g);return'<button type="button" data-goal="'+id+'|'+g+'" aria-pressed="'+(g===o.goal)+'"><b>'+g+'%</b><span>'+(!x.H&&!x.R?'No classes yet':x.R==null?x.need===Infinity?'Not reachable':x.need?'Attend '+x.need:'Can miss '+x.misses:x.misses<0?'Not reachable':'Can miss '+Math.min(x.misses,x.R))+'</span></button>'}).join('')+'</div></div>'+
  '<dl class="f06-facts">'+facts.map(([a,b])=>'<div><dt>'+a+'</dt><dd>'+b+'</dd></div>').join('')+'<div><dt>Marks</dt><dd>'+(mark?esc(mark.marks)+' from your table':pctText(o.pct)+(S.marks?.openAttendanceTable&&!table.length?' <button type="button" class="st-link" data-do="table">Set your marks table</button>':table.length?', below your table':', no marks table yet'))+'</dd></div></dl>'+
  (plan.length?'<div><h4>Planned absences</h4><ul class="fx-list">'+plan.map(p=>planLine(p,'-'+c.id)).join('')+'</ul></div>':'')+
  (made.length?'<div><h4>Extra classes</h4><ul class="fx-list">'+made.slice(0,6).map(e=>{const k='f06x:'+e.date+'~'+e.slot+':';return'<li class="fx-row" data-ref="extra:'+esc(e.date+'~'+e.slot)+'"><div class="grow"><span class="title">'+esc(day(e.date))+' <button type="button" class="f06-edit" data-edit="'+k+'time" aria-label="Time">'+esc(e.time||'Add time')+'</button></span><span class="fx-meta"><button type="button" class="f06-edit" data-edit="'+k+'kind" aria-label="Type">'+(kindWord(e.kind)||'Other')+'</button><button type="button" class="f06-edit" data-edit="'+k+'room" aria-label="Room">'+esc(e.room||'Add room')+'</button></span></div>'+(e.marked?K.badge('Marked'):K.button('Remove',{small:true,kind:'quiet',attrs:{'data-unextra':e.date+'|'+e.slot}}))+'</li>'}).join('')+'</ul></div>':'')+
  '<div><h4>History</h4>'+(rows.length?'<ul class="fx-list">'+(all?rows:rows.slice(0,6)).map(h=>historyRow(c,h)).join('')+'</ul>'+(rows.length>6?'<button type="button" class="st-link" data-all="'+id+'">'+(all?'Show fewer':'Show all '+rows.length)+'</button>':''):'<p class="fx-note">Marks appear here after you confirm a class.</p>')+'</div>'+
  '<details data-key="calc-'+id+'"><summary>How this is calculated</summary><div class="f06-calc"><p>Attended '+o.present+' and duty leave '+o.duty+' make '+o.P+'. Held is '+o.H+(o.pct==null?'.':', so '+(o.H-o.P)+' missed and attendance is '+pctText(o.pct,o.goal)+'.')+'</p><p>Duty leave counts as attended. The class stays in classes held and is not a miss.</p>'+
  (o.R==null?'<p>Classes left are unknown'+(linkOf(c)!=='on'&&matches(c).length?', because '+esc(codeOf(c))+' is not linked to Schedule':'')+'. The line counts the classes in a row from now.</p>':'<p>Classes left are '+o.R+(o.source==='typed'?', which you entered.':', read from your schedule'+(o.by?o.by:'')+'.')+' The budget is the most you can miss while ('+o.P+' + '+o.R+' − missed) ÷ ('+o.H+' + '+o.R+') stays at '+o.goal+'% or more.</p>')+
  (off.length?'<p>Left out: '+esc(off.map(h=>h.name+' '+short(h.start)+(h.end!==h.start?' to '+short(h.end):'')).join(', '))+'.</p>':'')+'<p>Cancelled and unmarked classes do not count.</p></div></details></div>'
}
function linkQuestion(c){
 const list=matches(c),n=list.filter(x=>!x.date).length,code=codeOf(c)
 return'<div class="f06-strip f06-choice" role="group" aria-label="'+esc(code)+' and Schedule"><span>Use '+esc(code)+' classes from Schedule here?<small>Schedule has '+(n?plural(n,'class','classes')+' a week':plural(list.length,'class','classes'))+'. The budget leaves '+((n||list.length)===1?'it':'them')+' out until you choose.</small></span>'+
  K.button('Link',{small:true,attrs:{'data-linkon':c.id}})+K.button('Keep separate',{small:true,kind:'quiet',attrs:{'data-linkoff':c.id}})+'</div>'
}
function courseRow(c){
 const o=outlook(c),isOpen=view.open.has(String(c.id)),risk=o.risk&&!quietRisk(c.id),id=esc(c.id),rest=o.more+(o.below&&o.R!=null&&o.misses>=0&&o.need?'. Attend the next '+o.need+' to reach '+o.goal+'%':'')
 let main=o.more?o.text.slice(0,-o.more.length):o.text
 const link=linkOf(c),linkText=isOpen?'':link==='on'?'Linked to Schedule, '+weekText(c):link&&matches(c).length?'Kept separate from Schedule':''
 if(!o.H&&!o.R)main='Mark a class or sync with your portal to start.'
 return'<li class="f06-course'+(risk?' risk':'')+(isOpen?' open':'')+'" data-id="'+id+'" data-ref="course:'+id+'"><div class="f06-line">'+
  (courses().length>1?'<button type="button" class="f06-grip" data-handle aria-label="Move '+esc(codeOf(c))+'. Alt with an arrow key also moves it.">'+icon('equal')+'</button>':'')+
  '<button type="button" class="f06-name" data-expand="'+id+'" aria-expanded="'+isOpen+'"'+(titleOf(c)?' title="'+esc(codeOf(c)+' '+titleOf(c))+'"':'')+'><b>'+dot(codeOf(c),subjectOf(c))+esc(codeOf(c))+'</b>'+(titleOf(c)?'<span>'+esc(titleOf(c))+'</span>':'')+'</button>'+
  '<div class="f06-pct"><strong'+(o.pct==null?' class="none"':'')+'>'+pctText(o.pct,o.goal)+'</strong><span>goal '+edit(c.id,'goal',o.goal+'%','Goal')+'</span></div>'+
  '<p class="f06-budget">'+esc(main)+(rest?'<span class="f06-long">'+esc(rest)+'</span>':'')+(o.source==='typed'?' '+K.badge('Entered'):'')+(risk?' <button type="button" class="st-link" data-quiet="'+id+'">Not now</button>':'')+(o.R!=null&&effect(o)&&o.misses>=0&&o.H?'<span class="f06-effect">'+esc(effect(o))+'</span>':'')+(linkText?'<span class="f06-effect">'+esc(linkText)+'</span>':'')+'</p>'+
  '<div class="f06-tools">'+K.button('Mark',{small:true,iconName:'plus',attrs:{'data-mark':c.id,'aria-label':'Mark '+codeOf(c)}})+more({'data-more':'course:'+c.id,'aria-label':'More for '+codeOf(c)})+'</div></div>'+
  K.meter({value:o.pct||0,target:o.goal,max:100,label:codeOf(c)+' '+pctText(o.pct,o.goal)+', goal '+o.goal+'%',color:risk?'var(--warm)':''})+(undecided(c)?linkQuestion(c):'')+(isOpen?details(c,o):'')+'</li>'
}
// Scheduled subjects that have no attendance course yet.
function untracked(){
 const found=new Map()
 for(let w=0;w<7;w++)for(const b of scheduled(w)){
  if(!b.activity||prefs()[b.id]?.tracked===false)continue
  const who=courseFor(b);if(who.id!=null||who.ask||who.apart||who.gone)continue
  const x=S.subjects.get(b.subjectId)||S.subjects.get(known(b.activity)),code=x?.code||String(b.activity).split(':')[0].trim(),key='attendance-track:'+clean(code)
  if(!S.links.dismissed(key))found.set(code,{code,title:x?.name||'',subjectId:x?.id,key})
 }
 return[...found.values()]
}
// Archived courses whose classes are still in Schedule.
const backKey=id=>'attendance-restore:'+id
const returning=()=>[...new Set(allClasses().filter(({b})=>prefs()[b.id]?.tracked!==false).flatMap(({b})=>courseFor(b).gone||[]))].filter(c=>!S.links.dismissed(backKey(c.id)))
const returnStrip=()=>{
 const list=returning(),one=list.length===1;if(!one&&!list.length)return''
 return'<div class="f06-strip f06-back"><span>'+esc(list.map(c=>codeOf(c)).filter((x,i,a)=>a.indexOf(x)===i).join(', '))+(one?' is archived, and its classes are':' are archived, and their classes are')+' still in your schedule.</span>'+
  (one?K.button('Restore',{small:true,attrs:{'data-bringback':list[0].id,'aria-label':'Restore '+list[0].name}}):K.button('See archived',{small:true,attrs:{'data-do':'archive'}}))+K.button('Not now',{small:true,kind:'quiet',attrs:{'data-do':'noreturn'}})+'</div>'
}
const trackList=list=>'<form class="f06-track" data-track><ul class="fx-list">'+list.map((x,i)=>'<li class="fx-row"><label class="f06-tick"><input type="checkbox" name="on'+i+'" checked><span class="title">'+esc(x.code)+(x.title?' <span class="f06-title">'+esc(x.title)+'</span>':'')+'</span></label><label class="f06-mini">Attended<input class="fx-input" name="p'+i+'" aria-label="Attended, '+esc(x.code)+'" inputmode="numeric" placeholder="0"></label><label class="f06-mini">Held<input class="fx-input" name="h'+i+'" aria-label="Held, '+esc(x.code)+'" inputmode="numeric" placeholder="0"></label></li>').join('')+'</ul><p class="fx-warn f06-hold" role="alert"></p>'+
 '<div class="fx-actions"><button type="submit" class="fx-btn primary"><span>Track '+plural(list.length,'subject')+'</span></button></div></form>'
function courseList(){
 const list=courses(),found=untracked()
 if(!list.length)return found.length?K.panel(returnStrip()+'<p class="fx-note">Type what your portal shows so far, or leave the counts empty to start from zero.</p>'+trackList(found),{title:'Track '+(found.length===1?'this subject':'these '+found.length+' subjects')+' from your schedule',actionsHtml:K.button('Add course',{small:true,attrs:{'data-do':'add'}})}):K.panel(returnStrip()+K.empty('Add a course to see how many classes you can miss.',K.button('Add course',{kind:'primary',attrs:{'data-do':'add'}})+(P.hasTimetable()?'':K.button('Add your timetable',{kind:'quiet',attrs:{'data-open':'feature:schedule'}})),'calendar-check'))
 const t=P.term.current()
 return'<section class="fx-panel f06-courses" aria-label="Courses"><header><h3>Courses</h3>'+K.button('Add course',{small:true,kind:'quiet',iconName:'plus',attrs:{'data-do':'add'}})+'</header>'+
  (!t&&list.some(c=>outlook(c).source==='none'&&(linked(c)||!matches(c).length))?'<form class="f06-strip" data-term><label for="f06-end">When do classes end? This gives each course its full budget.</label><input class="fx-input" id="f06-end" name="end" type="date" min="'+P.addDays(today(),1)+'" required><button type="submit" class="fx-btn small"><span>Save date</span></button></form>':'')+
  (found.length?'<div class="f06-strip"><span>'+esc(found.map(x=>x.code).join(', '))+' '+(found.length===1?'is':'are')+' in your schedule but not tracked.</span>'+K.button('Track',{small:true,attrs:{'data-do':'trackmore'}})+K.button('Not now',{small:true,kind:'quiet',attrs:{'data-do':'nottrack'}})+'</div>':'')+
  returnStrip()+(!S.links.dismissed(HELP)&&list.some(c=>matches(c).length)?'<div class="f06-strip f06-help"><span>'+helpText+'</span>'+K.button('Got it',{small:true,attrs:{'data-do':'helped'}})+'</div>':'')+
  '<ul class="f06-list" data-courses>'+list.map(courseRow).join('')+'</ul></section>'
}

// ---------- Below the fold ----------

function oldEditor(){
 const days=[1,2,3,4,5,6,0].filter(w=>oldRows(w).length);if(!days.length)return''
 return'<details class="fx-panel" data-key="old"><summary>Classes not in Schedule</summary><p class="fx-note">These come from the old attendance timetable, a weekly list kept apart from Schedule. A weekday uses this list until you choose Use schedule for it, and past marks never change.</p>'+days.map(w=>{
  const using=attendanceState.useSchedule?.[w]
  return'<div class="f06-old"><header><h4>'+DAYS[w]+'</h4>'+(using?K.badge('Using schedule','good')+K.button('Use this list',{small:true,kind:'quiet',attrs:{'data-useold':w}}):K.button('Use schedule',{small:true,attrs:{'data-use':w}}))+K.button('Add class',{small:true,kind:'quiet',attrs:{'data-oldadd':w}})+'</header><ul class="fx-list">'+oldRows(w).map(x=>{const k='f06o:'+w+'~'+x.index+':',b=(f,t,l)=>'<button type="button" class="f06-edit" data-edit="'+k+f+'" aria-label="'+l+', '+esc(t)+'">'+esc(t)+'</button>';return'<li class="fx-row" data-ref="old:'+w+'-'+x.index+'"><div class="grow fx-meta">'+b('time',x.time||'Add time','Time')+b('course',codeOf(x.course),'Course')+b('kind',kindWord(x.kind)||'Other','Type')+b('room',x.room||'Add room','Room')+'</div>'+K.button('Remove',{small:true,kind:'quiet',attrs:{'data-oldremove':w+'|'+x.index}})+'</li>'}).join('')+'</ul></div>'
 }).join('')+'</details>'
}
function settingsBox(){
 const off=Object.entries(prefs()).filter(([,p])=>p.tracked===false).map(([id])=>({id,b:[0,1,2,3,4,5,6].flatMap(w=>scheduled(w).map(b=>({...b,w}))).find(b=>b.id===id)})).filter(x=>x.b)
 return'<details class="fx-panel" data-key="settings"><summary>Attendance settings</summary><div class="f06-settings"><p>'+helpText+'</p><label class="f06-tick"><input type="checkbox" data-prefill'+(prefill()?' checked':'')+'><span>Propose Present for each class. Nothing saves until you confirm.</span></label><p>Goal for new courses <button type="button" class="f06-edit" data-edit="f06s:all:goal" aria-label="Goal for new courses, '+defaultGoal()+'%">'+defaultGoal()+'%</button></p>'+
  (off.length?'<h4>Ignored classes</h4><ul class="fx-list">'+off.map(x=>'<li class="fx-row" data-ref="ignored:'+esc(x.id)+'"><span class="grow">'+esc(x.b.activity)+', '+DAYS[x.b.w]+' '+esc(x.b.time||'')+'</span>'+K.button('Stop ignoring',{small:true,attrs:{'data-unignore':x.id}})+'</li>').join('')+'</ul>':'')+'</div></details>'
}
function lower(){
 const plan=plans().filter(p=>p.to>=today()),gone=courses(true).filter(c=>c.archived)
 return(plan.length?K.panel('<ul class="fx-list">'+plan.map(p=>planLine(p)).join('')+'</ul>',{title:'Planned absences'}):'')+oldEditor()+
  (gone.length?'<details class="fx-panel" data-key="archived"><summary>Archived ('+gone.length+')</summary><ul class="fx-list">'+gone.map(c=>'<li class="fx-row" data-ref="course:'+esc(c.id)+'"><div class="grow"><span class="title">'+esc(c.name)+'</span><span class="fx-meta"><span>'+pctText(numbers(c).pct)+'</span>'+(c.archivedDate?'<span>Archived '+esc(day(localDate(new Date(c.archivedDate))))+'</span>':'')+'</span></div>'+K.button('Restore',{small:true,attrs:{'data-restore':c.id}})+K.button('Delete',{small:true,kind:'quiet danger',attrs:{'data-delete':c.id}})+'</li>').join('')+'</ul></details>':'')+settingsBox()
}

// ---------- Drawing ----------

let drawnAt=0,queued=false,stale=true,panel=/** @type {any} */(null)
const visible=()=>document.body.dataset.activeSub==='attendance'
function queue(){stale=true;if(queued)return;queued=true;queueMicrotask(()=>{queued=false;if(visible()||panel)draw()})}
const EDITS=new Set(['Goal','Code','Title','Attended before these marks','Held before these marks','Classes left','Class time','Class type','Class room','Class course','Extra class time','Extra class type','Extra class room','Goal for new courses'].map(x=>x+' changed'))
const lastMine=()=>S.undo.list().find(e=>mine.has(stamp(e))||EDITS.has(e.label))
/** @param {boolean} [ahead] */
function draw(ahead){
 if(panel)K.draw(panel.root,checkIn('-sheet'))
 if(!visible()&&ahead!==true){stale=true;return}
 const list=courses(),all=list.map(numbers),h=sum(all.map(n=>n.H)),p=sum(all.map(n=>n.P)),risks=list.filter(c=>outlook(c).risk).length,back=lastMine()
 const ok=K.draw(host,K.head('Attendance',{sub:list.length?(h?pctText(percent(p,h))+' overall, '+p+' of '+h+' classes':'No classes yet')+' in '+plural(list.length,'course')+(risks?'. '+risks+' at risk':''):'Mark each day once and see what you can still miss.',
  actionsHtml:(back?K.button('Undo',{kind:'quiet',attrs:{'data-do':'undo',title:'Undo '+back.label}}):'')+(list.length?K.button('Plan absence',{attrs:{'data-do':'plan'}})+K.button('Sync with portal',{attrs:{'data-do':'syncall'}}):'')})+
  (list.length||dayOf(today()).some(c=>c.courseId!=null)?'<div class="f06-main">'+checkIn()+courseList()+'</div>':courseList())+(courses(true).length?lower():''))
 stale=!ok;drawnAt=ui.minute()
 const rows=host.querySelector('[data-courses]')
 if(rows)ui.reorder(rows,{onMove:(id,to)=>moveCourse(id,to)})
}
// Runs after the redraw that a change queues, and moves focus to the control it names.
const land=sel=>queueMicrotask(()=>{const el=(panel?.root||host).querySelector(sel);if(el instanceof HTMLElement)el.focus({preventScroll:true})})
// With no neighbour left, focus goes to Add course.
const landOnMain=()=>queueMicrotask(()=>{const el=document.activeElement;if(visible()&&(!el||el===document.body||host.contains(el)&&el.matches('h2,h3')))host.querySelector('[data-do=add]')?.focus({preventScroll:true})})
const moveCourse=(id,to)=>commit(codeOf(course(id))+' moved',s=>{
 const active=s.subjects.filter(c=>!c.archived),from=active.findIndex(c=>String(c.id)===String(id)),[c]=active.splice(from,1)
 active.splice(to,0,c);s.subjects=[...active,...s.subjects.filter(c=>c.archived)]
})
// ---------- Dialogs ----------

// Points the fields at fault to their message, and clears the others. Returns the first one at fault.
let messages=0
const NOT_SAVED='Not saved. This browser has no storage left.',reason=out=>out?.problem==='No storage left'?NOT_SAVED:out?.problem||''
// The form saves before it closes, so a refused save keeps it open with what was typed.
const saveForm=async(options,write)=>{let out=/** @type {any} */(null);const v=await ui.form({...options,validate:v=>{out=write(v);return reason(out)}});return v?out:null}
const tie=(fields,note,bad)=>{
 note.id||='f06-note-'+(++messages)
 for(const f of fields)if(bad.includes(f)){f.setAttribute('aria-invalid','true');f.setAttribute('aria-describedby',note.id)}else{f.removeAttribute('aria-invalid');f.removeAttribute('aria-describedby')}
 return bad.find(Boolean)
}

const kindField=(value='L')=>({name:'kind',label:'Type',type:'select',value,options:KINDS})
const timeOk=v=>!v||/^([01]?\d|2[0-3]):[0-5]\d$/.test(v)?'':'Use a time like 14:20'
const whole=v=>/^\d+$/.test(String(v).trim())
async function addCourse(){
 const taken=new Set(courses(true).map(c=>clean(codeOf(c)))),first=S.subjects.list().find(x=>!taken.has(clean(x.code)))
 await saveForm({title:'Add course',action:'Add course',fields:[{name:'code',label:'Course',type:'subject',value:first?.code||'',other:false,any:'Choose a course',required:true},{name:'title',label:'Title',placeholder:'Optional, such as Lab',validate:(x,v)=>{const same=v.code&&sameName(nameOf(v.code,x||S.subjects.byCode(v.code)?.name));return!same?'':same.archived?'Archived already. Restore it, or change this title':'Tracked already. Give this one another title'}},
  {name:'present',label:'Attended so far',type:'number',min:0,step:1,value:0,validate:(x,v)=>!whole(x)?'Use a whole number':whole(v.held)&&+x>+v.held?'Attended is more than held':''},{name:'held',label:'Held so far',type:'number',min:0,step:1,value:0,validate:x=>whole(x)?'':'Use a whole number'},{name:'goal',label:'Goal in %',type:'number',min:1,max:100,step:'any',value:defaultGoal(),required:true}]},
 v=>addCourses([{...v,title:v.title||S.subjects.byCode(v.code)?.name||'',goal:+v.goal,subjectId:S.subjects.byCode(v.code)?.id}]))
}
const sameName=(name,but)=>courses(true).find(c=>String(c.id)!==String(but)&&c.name.toLowerCase()===name.toLowerCase())
async function extraClass(id,{date=shown(),type=''}={}){
 if(!courses().length)return showToast('Add a course first','info')
 let added=''
 const out=await saveForm({title:id&&type?'Add an extra class for '+codeOf(course(id))+'?':'Add an extra class',body:'One class on one day. It does not repeat.',action:'Add class',fields:[
  {name:'course',label:'Course',type:'select',value:id||courses()[0].id,options:courses().map(c=>[c.id,c.name])},{name:'date',label:'Date',type:'date',value:date,required:true},{name:'time',label:'Start time',type:'time'},kindField(),{name:'room',label:'Room'},
  {name:'type',label:'Result',type:'select',value:type,options:[['','Mark later'],...TYPES],validate:(x,v)=>x&&v.date>today()?'A future class can only be marked later':''}]},v=>{
  added=v.date
  return commit(extraName(v.course,v.date)+' added',s=>{const x=addExtra(s,{...v,courseId:v.course});if(v.type)putMark(s,course(v.course,s),v.type,{...x,day:v.date})})
 })
 if(out?.ok&&added<=today())goDay(added)
}
function markCourse(id,anchor,type){
 const next=dayOf(today()).filter(c=>open(c)&&String(c.courseId)===String(id)),c=next[0]
 if(!c)return void extraClass(id,{date:today(),type:type||'present'})
 const run=t=>{const out=saveMarks([{cls:c,type:t}],codeOf(course(id))+(c.time?' '+c.time:'')+' marked '+WORD[t].toLowerCase());if(out.ok)delete view.draft[today()]?.[c.id]}
 if(type||!anchor)return void run(type||'present')
 ui.menu(anchor,TYPES.map(([t,w])=>({label:w,detail:'Today'+(c.time?' '+c.time:''),run:()=>run(t)})),'Mark '+codeOf(course(id)))
}
function historyMenu(anchor,id,row){
 const h=course(id).history.find(x=>x.id===row)
 ui.menu(anchor,[...TYPES.filter(([t])=>t!==h.type).map(([t,w])=>({label:'Change to '+w,run:()=>correctHistory(id,row,t)})),h.dutyPending&&{label:'Not approved',run:()=>denyPending(id,row)},{label:'Remove mark',danger:true,run:()=>removeHistory(id,row)}],'Change mark')
}
const unitItems=c=>[1,2,3].map(n=>({label:'Count as '+plural(n,'class','classes'),detail:c.sureUnits&&c.units===n?'Current':n===(c.baseUnits||1)?'Default':'',run:()=>setPref(c.blockId,{units:n},className(c)+' counts as '+plural(n,'class','classes'))}))
// Other courses this weekly class could belong to.
const swapItems=c=>{
 if(c.source!=='schedule')return[]
 const b={id:c.blockId,subjectId:c.subjectId,activity:c.name},now=courseFor(b).id
 return courses().filter(x=>x.id!==now&&linkOf(x)!=='off'&&fits(x,b)).map(x=>({label:'Change course to '+[codeOf(x),titleOf(x)].filter(Boolean).join(' '),detail:'Every '+DAYS[S.parseDay(c.date).getDay()]+(c.mark?'. This mark stays':''),run:()=>pickCourse(c,x.id)}))
}
function classMenu(anchor,c){
 const p=proposal(c)
 ui.menu(anchor,c.mark?[{label:'Unmark this class',run:()=>undoMarks(c.date,[c.mark])},...swapItems(c),{label:'Open course',run:()=>openCourse(c.courseId)}]:[
  {label:'Confirm this class',detail:p.type?WORD[p.type]:'Choose a result first',disabled:!p.type,run:()=>confirmRows([{cls:c,type:p.type}])},
  ...unitItems(c),...swapItems(c),c.source==='schedule'&&{label:'Ignore this class every week',run:()=>ignoreClass(c)},
  c.source==='makeup'&&{label:'Remove extra class',danger:true,run:()=>removeExtra(c.date,c.slot)},{label:'Open course',run:()=>openCourse(c.courseId)}],'Class actions')
}
function openCourse(id){
 if(panel){panel.sheet.close();return void S.open({kind:'course',id})}
 if(course(id)?.archived)host.querySelector('details[data-key=archived]')?.setAttribute('open','');else{view.open.add(String(id));draw()}host.querySelector('[data-ref="course:'+CSS.escape(String(id))+'"]')?.scrollIntoView({block:'nearest',behavior:studyReduced()?'auto':'smooth'})
}
// Goes to the question about the link of one course.
function openChoice(id){
 if(panel){panel.sheet.close();S.open({feature:'attendance'})}
 land('[data-linkon="'+CSS.escape(String(id))+'"]')
 queueMicrotask(()=>document.activeElement?.scrollIntoView({block:'center',behavior:studyReduced()?'auto':'smooth'}))
}
const archivedCount=()=>courses(true).filter(c=>c.archived).length
function openArchive(){
 S.open({feature:'attendance'})
 if(!archivedCount())return void showToast('No archived courses','info')
 draw()
 // Search closes first and puts focus back, so this comes after it.
 setTimeout(()=>{
  const box=host.querySelector('details[data-key=archived]'),summary=box?.querySelector('summary');if(!summary)return
  box.setAttribute('open','')
  summary.scrollIntoView({block:'center',behavior:studyReduced()?'auto':'smooth'});summary.focus({preventScroll:true})
 },30)
}

function planAbsence(preset=/** @type {any} */({})){
 const old=preset.id&&plans().find(p=>p.id===preset.id),next=P.addDays(today(),1)
 const d={id:old?.id,from:old?.from||preset.date||next,to:old?.to||preset.date||next,reason:old?.reason||'Absent',note:old?.note||'',off:new Set(old?.except||[]),only:preset.blockId&&!old?preset.date+'~'+preset.blockId:'',blocks:old?.blockIds||[]}
 const key=c=>c.date+'~'+c.blockId,within=()=>!d.from||!d.to?'Choose both dates':d.from<today()?'Choose today or later':d.to<d.from?'The last day is before the first':d.to>P.addDays(d.from,60)?'Plan at most 60 days at a time':''
 const list=()=>within()?[]:classesFrom(d.from,d.to)
 const picked=c=>!d.off.has(key(c))&&(!d.blocks.length||d.blocks.includes(c.blockId))
 if(d.only)for(const c of list())if(key(c)!==d.only)d.off.add(key(c))
 const sheet=ui.sheet({title:old?'Edit planned absence':'Plan absence',kind:'panel',content:'<div class="f06-plan"><div class="f06-two"><label class="st-field"><span>First day</span><input class="fx-input" type="date" name="from" min="'+today()+'" value="'+d.from+'"></label><label class="st-field"><span>Last day</span><input class="fx-input" type="date" name="to" min="'+today()+'" value="'+d.to+'"></label></div>'+
  '<div class="fx-seg" role="group" aria-label="Reason">'+['Absent','Medical','Travel','Duty leave'].map(r=>'<button type="button" data-reason="'+r+'" aria-pressed="'+(r===d.reason)+'">'+r+'</button>').join('')+'</div><label class="st-field"><span>Note</span><input class="fx-input" name="note" placeholder="Optional" value="'+esc(d.note)+'"></label><p class="fx-warn f06-hold" data-problem role="alert"></p><div data-out></div></div>',
  actions:[{label:'Cancel'},{label:'Save plan',primary:true,run:save}]})
 const out=sheet.body.querySelector('[data-out]'),warn=sheet.body.querySelector('[data-problem]')
 function preview(){
  const problem=within(),all=list(),on=all.filter(picked),by=[...new Set(on.map(c=>c.courseId))].map(id=>course(id))
  if(warn.textContent!==problem)warn.textContent=problem
  const[from,to]=['from','to'].map(n=>sheet.body.querySelector('[name='+n+']'))
  tie([from,to],warn,!problem?[]:!d.from||d.from<today()?[from]:[to])
  if(problem){out.innerHTML='';return}
  out.innerHTML=(by.length?'<h4>Effect</h4><ul class="fx-list" aria-live="polite">'+by.map(c=>{
    const o=outlook(c),mineNow=on.filter(x=>x.courseId===c.id),n=sum(mineNow.map(x=>x.units)),others=sum(left(c.id).filter(x=>{const p=planFor(x.date,x.blockId);return p&&p.id!==d.id}).map(x=>x.units))
    const a=o.misses-others,b=a-n,known=o.R!=null,bad=known?b<0:percent(o.P,o.H+n)<o.goal-1e-9
    const go=known&&bad&&a>=0?mineNow.slice(0,-b):[]
    return'<li class="fx-row"><div class="grow"><span class="title">'+esc(codeOf(c))+' '+(known?'budget '+a+' → '+b:pctText(o.pct,o.goal)+' → '+pctText(percent(o.P,o.H+n),o.goal))+'</span>'+(bad?'<span class="fx-warn">'+(d.reason==='Duty leave'?'Below '+o.goal+'% unless the duty leave is approved.':'Falls below '+o.goal+'%.')+(go.length?' Attend '+esc(go.map(x=>day(x.date)+(x.time?' '+x.time:'')).join(', '))+' to stay at the goal.':'')+'</span>':'')+'</div></li>'}).join('')+'</ul>':'')+
   (all.length?'<h4>Classes</h4><ul class="fx-list">'+all.map(c=>'<li class="fx-row"><label class="f06-tick"><input type="checkbox" data-pick="'+esc(key(c))+'"'+(picked(c)?' checked':'')+'><span>'+esc(day(c.date))+' <span class="fx-num">'+esc(c.time)+'</span> <b>'+esc(codeOf(course(c.courseId)))+'</b></span></label></li>').join('')+'</ul>':'<p class="fx-note">No tracked classes on '+(d.from===d.to?'this day':'these days')+'.</p>')
 }
 function save(){
  const all=list(),on=all.filter(picked)
  if(within()||!on.length){
   preview()
   if(within())sheet.body.querySelector('[aria-invalid=true]')?.focus()
   else{warn.textContent=all.length?'Choose at least one class':'Choose days with a tracked class';const picks=[...out.querySelectorAll('[data-pick]')];tie(picks,warn,picks.length?[picks[0]]:[])?.focus()}
   return
  }
  const except=all.filter(c=>!picked(c)).map(key)
  const problem=reason(savePlan({...(d.id&&{id:d.id}),from:d.from,to:d.to,reason:d.reason,note:d.note.trim(),blockIds:[],except}))
  if(problem)warn.textContent=problem;else sheet.close()
 }
 sheet.body.addEventListener('input',e=>{
  const t=/** @type {any} */(e.target)
  if(t.dataset.pick){d.blocks=[];t.checked?d.off.delete(t.dataset.pick):d.off.add(t.dataset.pick)}
  else if(t.name==='from'){if(d.to===d.from||d.to<t.value)sheet.body.querySelector('[name=to]').value=d.to=t.value;d.from=t.value}
  else if(t.name)d[t.name]=t.value
  if(t.name!=='note'){const pick=t.dataset.pick;preview();if(pick)out.querySelector('[data-pick="'+CSS.escape(pick)+'"]')?.focus()}
 })
 K.on(sheet.body,'click','[data-reason]',b=>{d.reason=b.dataset.reason;for(const x of sheet.body.querySelectorAll('[data-reason]'))x.setAttribute('aria-pressed',String(x===b));preview()})
 preview()
}

function openSync(ids){
 const list=ids.map(id=>course(id)).filter(Boolean);if(!list.length)return
 const now=new Map(list.map(c=>[String(c.id),numbers(c)])),keep=new Set(),one=list.length===1
 const field=(c,name,label,v)=>'<label class="f06-mini">'+label+'<input class="fx-input" inputmode="numeric" data-sy="'+esc(c.id)+'" name="'+name+'" value="'+v+'"></label>'
 const sheet=ui.sheet({title:one?'Sync '+codeOf(list[0]):'Sync with portal',kind:'panel',content:'<p class="fx-note">Type the numbers from your portal. Leave duty leave out of Attended.</p>'+list.map(c=>{const n=now.get(String(c.id));return'<fieldset class="f06-sync" data-course="'+esc(c.id)+'"><legend>'+esc(c.name)+'</legend><div class="f06-three">'+field(c,'present','Attended',n.present)+field(c,'held','Held',n.H)+field(c,'duty','Duty leave',n.duty)+'</div><div data-out aria-live="polite"></div></fieldset>'}).join('')+'<p class="fx-warn" data-refused role="alert"></p>',
  actions:[{label:'Cancel'},{label:'Save sync',primary:true,run:save}]})
 const read=c=>{
  const box=sheet.body.querySelector('[data-course="'+CSS.escape(String(c.id))+'"]'),v=Object.fromEntries(['present','held','duty'].map(k=>[k,/** @type {any} */(box.querySelector('[name='+k+']')).value.trim()])),n=now.get(String(c.id))
  const odd=Object.keys(v).filter(k=>!whole(v[k])),over=!odd.length&&+v.present+ +v.duty>+v.held
  const bad=odd.length?'Use whole numbers':over?'Attended and duty leave are more than held':'',at=odd.length?odd:over?['present','held',...(+v.duty?['duty']:[])]:[]
  const x={present:+v.present,held:+v.held,duty:+v.duty},own=dutyRows(c).filter(h=>!h.synced),short=bad?0:Math.max(0,own.length-x.duty)
  return{box,x,n,own,short,bad,at,chosen:own.filter(h=>keep.has(c.id+'|'+h.id)),changed:x.present!==n.present||x.held!==n.H||x.duty!==n.duty}
 }
 function preview(c){
  const{box,x,n,own,short,bad,at,chosen,changed}=read(c),out=box.querySelector('[data-out]'),g=goalOf(c)
  // Ties the message to the fields it is about.
  const fault=()=>{const fields=[...box.querySelectorAll('[data-sy]')],note=out.querySelector('[role=alert]:not([data-count])');if(note)tie(fields,note,fields.filter(f=>at.includes(f.name)));else tie(fields,out,[])}
  if(bad||!changed){out.innerHTML=bad?'<p class="fx-warn" role="alert">'+bad+'</p>':'<p class="fx-note">Same as the numbers here.</p>';fault();return}
  fault()
  const gap=x.held-n.H,missing=gap>0?[...pastDays().flatMap(d=>d.list),...dayOf(today()).filter(waiting)].filter(k=>k.courseId===c.id):[]
  out.innerHTML='<p>'+pctText(n.pct,g)+' → <b>'+pctText(percent(x.present+x.duty,x.held),g)+'</b>. Attended '+n.present+' → '+x.present+', held '+n.H+' → '+x.held+', duty leave '+n.duty+' → '+x.duty+'.</p>'+
   (missing.length?'<p class="fx-note">The portal has '+plural(gap,'more class','more classes')+'. These unmarked classes could explain it. '+esc(missing.slice(0,6).map(k=>day(k.date)+(k.time?' '+k.time:'')).join(', '))+'.</p>':'')+
   (short?'<p>The portal has less duty leave. Choose '+short+' to change to Absent.</p><p class="fx-warn f06-hold" data-count role="alert"></p>'+own.map(h=>'<label class="f06-tick"><input type="checkbox" data-leave="'+esc(c.id+'|'+h.id)+'"'+(chosen.includes(h)?' checked':'')+'><span>'+esc(day(h.day||localDate(new Date(h.date))))+' '+esc(h.time||'')+'</span></label>').join(''):'')
 }
 function save(){
  const rows=[]
  for(const c of list){
   const r=read(c);if(!r.changed&&!one)continue
   if(r.bad||r.short!==r.chosen.length&&r.short){preview(c);
    const picks=[...r.box.querySelectorAll('[data-leave]')],count=r.box.querySelector('[data-count]')
    if(r.bad)r.box.querySelector('[aria-invalid=true]')?.focus();else{count.textContent='Choose exactly '+r.short;tie(picks,count,[picks[0]])?.focus()}
    return
   }
   rows.push({id:c.id,...r.x,absent:r.short?r.chosen.map(h=>h.id):[]})
  }
  const problem=rows.length?reason(applySync(rows)):'',note=sheet.body.querySelector('[data-refused]')
  note.textContent=problem
  if(problem)note.scrollIntoView({block:'nearest'});else sheet.close()
 }
 sheet.body.addEventListener('input',e=>{
  const t=/** @type {any} */(e.target)
  if(t.dataset.leave){t.checked?keep.add(t.dataset.leave):keep.delete(t.dataset.leave);return}
  if(t.dataset.sy)preview(course(t.dataset.sy))
 })
 sheet.body.addEventListener('focusin',e=>{const t=/** @type {any} */(e.target);if(t.dataset.sy)t.select()})
 sheet.body.addEventListener('keydown',e=>{if(e.key==='Enter'&&/** @type {any} */(e.target).dataset.sy){e.preventDefault();save()}})
 list.forEach(preview)
 const first=/** @type {any} */(sheet.body.querySelector('input'));first.focus();first.select()
}

// ---------- In-place edits ----------

const [splitOld,splitExtra]=[id=>id.split('~').map(Number),id=>{const[date,slot]=id.split('~');return{date,slot:+slot}}]
const oldName=(w,x)=>slotName(x?.course?codeOf(x.course):'Class',w,x?.time)
const oldRow=id=>{const[w,i]=splitOld(id);return oldRows(w).find(x=>x.index===i)}
const setOld=(id,change)=>{const[w,i]=splitOld(id);editOld(w,oldName(w,oldRow(id))+' changed',rows=>rows.map((r,n)=>n===i?{...r,...change}:r))}
const extraRow=id=>{const{date,slot}=splitExtra(id);return(attendanceState.makeups?.[date]||[]).find(e=>e.slot===slot)}
const setExtra=(id,change)=>{const{date,slot}=splitExtra(id);commit(extraName(extraRow(id).id,date)+' changed',s=>{Object.assign(s.makeups[date].find(e=>e.slot===slot),change)})}
const setStart=(id,change)=>editCourse(id,'starting numbers changed',c=>{
 const a=startOf(c),b={...a,...change}
 if(b.present>b.held)return'Attended is more than held'
 c.currentPresent+=b.present-a.present;c.currentTotal+=b.held-a.held
})
ui.editable('f06c',{
 goal:{label:'Goal',type:'number',min:1,max:100,step:'any',required:true,get:id=>goalOf(course(id)),set:(id,v)=>editCourse(id,'goal set to '+v+'%',c=>{c.goal=v})},
 code:{label:'Code',type:'text',required:true,validate:(v,id)=>v.includes(':')?'Leave out the colon':sameName(nameOf(v,titleOf(course(id))),id)?'This course is already tracked':'',get:id=>codeOf(course(id)),set:(id,v)=>editCourse(id,'code changed to '+v,c=>{
  // Another code points at other Schedule classes, so the link is asked for again.
  if(clean(v)!==clean(codeOf(c)))delete c.scheduleLink
  c.name=nameOf(v,titleOf(c));const sid=known(v);if(sid)c.subjectId=sid;else delete c.subjectId
 })},
 title:{label:'Title',type:'text',validate:(v,id)=>sameName(nameOf(codeOf(course(id)),v),id)?'This course is already tracked':'',get:id=>titleOf(course(id)),set:(id,v)=>editCourse(id,v?'title changed to '+v:'title removed',c=>{c.name=nameOf(codeOf(c),v)})},
 upcoming:{label:'Classes left',type:'number',min:0,step:1,validate:v=>v===''||whole(v)?'':'Use a whole number',get:id=>num(course(id).futureTotal)||'',set:(id,v)=>editCourse(id,v?'has '+plural(v,'class','classes')+' left':'classes left cleared',c=>{c.futureTotal=v||0})},
 startPresent:{label:'Attended before these marks',type:'number',min:0,step:1,required:true,validate:(v,id)=>!whole(v)?'Use a whole number':+v>startOf(course(id)).held?'More than held':'',get:id=>startOf(course(id)).present,set:(id,v)=>setStart(id,{present:v})},
 startHeld:{label:'Held before these marks',type:'number',min:0,step:1,required:true,validate:(v,id)=>!whole(v)?'Use a whole number':+v<startOf(course(id)).present?'Less than attended':'',get:id=>startOf(course(id)).held,set:(id,v)=>setStart(id,{held:v})}
})
ui.editable('f06s',{goal:{label:'Goal for new courses',type:'number',min:1,max:100,step:'any',required:true,get:defaultGoal,set:(id,v)=>commit('Goal for new courses changed',s=>{s.defaultGoal=v})}})
ui.editable('f06o',{
 time:{label:'Class time',type:'time',get:id=>oldRow(id).time||'',set:(id,v)=>setOld(id,{time:v})},
 kind:{label:'Class type',type:'select',options:KINDS,get:id=>oldRow(id).kind||'',set:(id,v)=>setOld(id,{kind:v})},
 room:{label:'Class room',type:'text',get:id=>oldRow(id).room||'',set:(id,v)=>setOld(id,{room:v})},
 course:{label:'Class course',type:'select',get options(){return courses().map(c=>[c.id,c.name])},get:id=>oldRow(id).id,set:(id,v)=>setOld(id,{id:course(v).id})}
})
ui.editable('f06x',{
 time:{label:'Extra class time',type:'time',get:id=>extraRow(id).time||'',set:(id,v)=>setExtra(id,{time:v})},
 kind:{label:'Extra class type',type:'select',options:KINDS,get:id=>extraRow(id).kind||'',set:(id,v)=>setExtra(id,{kind:v})},
 room:{label:'Extra class room',type:'text',get:id=>extraRow(id).room||'',set:(id,v)=>setExtra(id,{room:v})}
})

// ---------- Clicks and keys ----------

// Restoring from one of its Schedule classes also links the course.
function archive(id,on=true,link=false){
 const c=course(id),n=numbers(c).H
 editCourse(id,on?'archived':'restored',c=>{if(on){c.archived=true;c.archivedDate=new Date().toISOString()}else{c.archived=false;delete c.archivedDate;if(link)c.scheduleLink='on'}},on?{message:codeOf(c)+' archived. '+(n?'Its '+plural(n,'class is','classes are')+' kept':'Find it under Archived')}:undefined)
 landOnMain()
}
function askArchive(id){
 const c=course(id);if(!c||c.archived)return
 const n=numbers(c),week=linked(c)&&matches(c).length
 const sheet=ui.sheet({title:'Archive '+c.name+'?',kind:'ask',content:'<p>'+(n.H?'Its '+plural(n.H,'class','classes')+', marks and goal stay as they are':'Its goal and settings stay as they are')+'. You can restore it under Archived.</p>'+(week?'<p>Its classes stay in Schedule, and Attendance stops asking about them.</p>':''),
  actions:[{label:'Cancel'},{label:'Archive',primary:true,run:x=>{x.close();archive(id)}}]})
 const first=sheet.el.querySelector('footer button');if(first instanceof HTMLElement)first.focus({preventScroll:true})
}
function drop(id){
 commit(codeOf(course(id))+' deleted',s=>{
  s.subjects=s.subjects.filter(c=>String(c.id)!==String(id))
  // Its extra classes and day marks go with it, so nothing points at a missing course.
  const keep=x=>String(x.subjectId??x.id)!==String(id)
  for(const[date,list]of Object.entries(s.makeups||{})){s.makeups[date]=list.filter(keep);if(!s.makeups[date].length)delete s.makeups[date]}
  for(const[date,log]of Object.entries(s.dayLog||{})){log.classes=(log.classes||[]).filter(keep);if(!log.classes.length)delete s.dayLog[date]}
 })
 landOnMain()
}
function remove(id){
 const c=course(id);if(!c)return
 const n=numbers(c),marked=(c.history||[]).filter(h=>!h.synced).length,made=extras(c.id).length,plan=plans().filter(p=>p.to>=today()&&planHits(p,c.id)).length
 const goes=[n.H&&'Attendance of '+n.P+' in '+plural(n.H,'class','classes'),marked&&plural(marked,'marked class','marked classes'),made&&plural(made,'extra class','extra classes')].filter(Boolean)
 const sheet=ui.sheet({title:'Delete '+c.name+'?',kind:'ask',content:(goes.length?'<p>These go with it:</p><ul class="f06-goes">'+goes.map(x=>'<li>'+x+'</li>').join('')+'</ul>':'<p>It has no recorded classes.</p>')+(plan?'<p>'+plural(plan,'planned absence','planned absences')+' will no longer cover it.</p>':'')+
   '<p>'+(c.archived?'':'Archive hides the course and keeps everything. ')+'You can undo a delete until you reload the page.</p>',
  actions:[{label:'Cancel'},...(c.archived?[]:[{label:'Archive instead',run:x=>{x.close();archive(id)}}]),{label:'Delete course',danger:true,run:x=>{x.close();drop(id)}}]})
 const first=sheet.el.querySelector('footer button');if(first instanceof HTMLElement)first.focus({preventScroll:true})
}
// Moving a weekday to Schedule also links the courses on its old list, unless one was kept separate.
const move=(days,on)=>commit(days.map(w=>DAYS[w]).join(', ')+(days.length===1?' uses ':' use ')+(on?'Schedule':'the old list'),s=>{
 s.useSchedule={...s.useSchedule}
 const ids=new Set(days.flatMap(w=>oldRows(w)).map(x=>x.course).filter(undecided).map(c=>c.id))
 for(const w of days)if(on)s.useSchedule[w]=true;else delete s.useSchedule[w]
 if(on)for(const c of s.subjects)if(ids.has(c.id))c.scheduleLink='on'
})
const addOld=async wd=>{
 await saveForm({title:'Add a '+DAYS[wd]+' class',action:'Add class',fields:[{name:'course',label:'Course',type:'select',options:courses().map(c=>[c.id,c.name])},{name:'time',label:'Start time',type:'time'},kindField(),{name:'room',label:'Room'}]},
 v=>editOld(wd,oldName(wd,{course:course(v.course),time:v.time})+' added',(rows,slot)=>[...rows,{id:course(v.course).id,slot,time:v.time,kind:v.kind,room:v.room}]))
}
const removeOld=(wd,i)=>editOld(wd,oldName(wd,oldRows(wd).find(x=>x.index===+i))+' removed',rows=>rows.filter((_,n)=>n!==+i))
function showNext(id){
 const hit=needed(course(id))[0]||left(id)[0]
 if(!hit)return showToast(linked(course(id))?'No '+codeOf(course(id))+' class left on your schedule':codeOf(course(id))+' is not linked to Schedule','info')
 if(hit.source!=='schedule')return S.open({feature:'schedule'})
 S.open(S.records.block?.list().some(b=>b.id===hit.date+'~'+hit.blockId)?{kind:'block',id:hit.date+'~'+hit.blockId}:{feature:'schedule'})
}
const track=(list,form)=>{
 const rows=list.map((x,i)=>({...x,i,on:form.elements['on'+i].checked,present:form.elements['p'+i].value.trim()||'0',held:form.elements['h'+i].value.trim()||'0'})).filter(x=>x.on)
 const odd=rows.find(x=>!whole(x.present)||!whole(x.held)),over=!odd&&rows.find(x=>+x.present>+x.held)
 let bad=!rows.length?'Choose at least one subject':odd?'Use whole numbers for '+odd.code:over?over.code+' has more attended than held':''
 form.querySelector('[role=alert]').textContent=bad
 tie([...form.querySelectorAll('input')],form.querySelector('[role=alert]'),!rows.length?[form.elements.on0]:odd?[!whole(odd.present)&&form.elements['p'+odd.i],!whole(odd.held)&&form.elements['h'+odd.i]]:over?[form.elements['p'+over.i],form.elements['h'+over.i]]:[])?.focus()
 if(!bad)form.querySelector('[role=alert]').textContent=bad=reason(addCourses(rows.map(x=>({code:x.code,title:x.title,subjectId:x.subjectId,present:+x.present,held:+x.held,link:'on'}))))
 return!bad
}
const DO={
 confirm:confirmDay,undo:()=>lastMine()?.undo(),plan:()=>planAbsence(),syncall:()=>openSync(courses().map(c=>c.id)),add:addCourse,extra:()=>extraClass(),undoday:()=>undoMarks(shown()),
 useall:()=>move(handover(),true),clearpast:()=>commit('Earlier days left unmarked',s=>{s.unmarkedFrom=today()}),table:()=>S.marks.openAttendanceTable(),
 archive:openArchive,noreturn:()=>S.undo.run('Restore offer hidden for '+returning().map(codeOf).join(', '),()=>{for(const c of returning())S.links.dismiss(backKey(c.id))}),
 nottrack:()=>S.undo.run(untracked().map(x=>x.code).join(', ')+' left untracked',()=>{for(const x of untracked())S.links.dismiss(x.key)}),helped:()=>{S.undo.run('Schedule and Attendance note hidden',()=>S.links.dismiss(HELP),{message:'Note hidden. It stays in Attendance settings'});queue();land('.f06-courses [data-expand]')},
 trackmore(){const list=untracked(),sheet=ui.sheet({title:'Track from your schedule',kind:'panel',content:trackList(list)});sheet.body.querySelector('form').addEventListener('submit',e=>{e.preventDefault();if(track(list,e.target))sheet.close()})}
}
const pair=v=>{const i=v.indexOf('|');return[v.slice(0,i),v.slice(i+1)]}
const classById=id=>dayOf(shown()).find(c=>c.id===id),classByBlock=id=>dayOf(shown()).find(c=>c.blockId===id)
const CLICKS={
 do:(v,b)=>DO[v](b),day:stepDay,set:(v,b)=>choose(b.closest('[data-id]').dataset.id,v),
 ison:v=>{if(!P.term.current())return;P.term.setOverride(shown(),{blockId:v,runs:true});queue()},which:(v,b)=>pickCourse(classByBlock(v),b.dataset.course),
 trackone:v=>{const c=classByBlock(v),x=S.subjects.get(c.subjectId);addCourses([{code:x?.code||c.name.split(':')[0].trim(),title:x?.name||'',subjectId:x?.id,link:'on'}]);land('.f06-class[data-id="'+CSS.escape(c.id)+'"]')},
 bringback:(v,b)=>{const row=b.closest('.f06-class')?.dataset.id;archive(v,false,true);land(row?'.f06-class[data-id="'+CSS.escape(row)+'"]':'[data-expand="'+CSS.escape(v)+'"]')},
 ignore:v=>ignoreClass(classByBlock(v)),unignore:v=>{const x=allClasses().find(x=>x.b.id===v);setPref(v,{tracked:true},x?slotName(codeOf({name:x.b.activity}),x.w,String(x.b.time||'').split('-')[0])+' tracked again':'Class tracked again')},
 linkon:v=>setLink(v,true),linkoff:v=>setLink(v,false),choose:v=>openChoice(v),
 classmore:(v,b)=>classMenu(b,classById(v)),units:(v,b)=>ui.menu(b,unitItems(classById(v)),'How many classes this counts as'),
 approve:v=>correctHistory(...pair(v),'duty',{approved:true}),deny:v=>denyPending(...pair(v)),toduty:v=>correctHistory(...pair(v),'duty'),hist:(v,b)=>historyMenu(b,...pair(v)),
 expand:v=>{if(!view.open.delete(v))view.open.add(v);draw()},all:v=>{if(!view.all.delete(v))view.all.add(v);draw()},mark:(v,b)=>markCourse(v,b),
 quiet:v=>S.undo.run(codeOf(course(v))+' warning hidden for today',()=>S.links.dismiss(riskKey(v),{until:today()})),goal:v=>{const[id,g]=pair(v);if(goalOf(course(id))!==+g)editCourse(id,'goal set to '+g+'%',c=>{c.goal=+g})},clearleft:v=>editCourse(v,'classes left cleared',c=>{c.futureTotal=0}),
 sync:v=>openSync([v]),next:showNext,extrafor:v=>extraClass(v,{date:today()}),archive:askArchive,restore:v=>archive(v,false),delete:remove,
 plan:v=>planAbsence({id:v}),unplan:v=>commit(planName(plans().find(p=>p.id===v))+' removed',s=>{s.plans=s.plans.filter(p=>p.id!==v)}),unextra:v=>{const[d,s]=pair(v);removeExtra(d,+s)},
 use:v=>move([+v],true),useold:v=>move([+v],false),oldadd:v=>addOld(+v),oldremove:v=>{const[w,i]=pair(v);removeOld(+w,i)}
}
const wire=root=>{for(const[name,fn]of Object.entries(CLICKS))K.on(root,'click','button[data-'+name+']',b=>fn(b.dataset[name],b))}
wire(host)
// The same check-in in a sheet, for Today. It closes once every class of the day is marked.
function openCheckIn(date=today()){
 const root=document.createElement('div');root.dataset.feature='F06'
 view.date=date<today()?date:''
 const sheet=ui.sheet({title:'Check in',kind:'panel',content:body=>body.append(root),onClose:()=>{panel=null;view.date='';queue()}})
 panel={root,sheet};wire(root);draw()
 const go=root.querySelector('[data-do=confirm]');if(go instanceof HTMLElement)go.focus()
}
K.on(host,'change','[data-prefill]',el=>commit(el.checked?'Classes start as Present':'Classes start blank',s=>{s.prefill=el.checked}))
host.addEventListener('submit',e=>{
 const form=/** @type {any} */(e.target);e.preventDefault()
 if(form.matches('[data-track]'))track(untracked(),form)
 if(form.matches('[data-term]')){const end=form.elements.end.value,start=[P.addDays(today(),-LOOK_BACK),...courses().map(madeOn).filter(Boolean)].sort()[0];const out=P.term.save({name:'Current term',start,end});if(out.problem){if(reason(out)!==NOT_SAVED)showToast(out.problem,'warning')}else queue()}
})
const rowOf=e=>e.target.closest?.('.f06-class'),here=e=>rowOf(e)||host.querySelector('.f06-class:not(.marked)')||host.querySelector('.f06-class')
for(const[key,type]of[['p','present'],['a','absent'],['d','duty'],['c','cancelled']])S.keys.register({key,scope:'attendance',label:'Mark '+WORD[type],when:e=>!!here(e),run:e=>{const id=here(e).dataset.id;choose(id,type);host.querySelector('.f06-class[data-id="'+CSS.escape(id)+'"]')?.focus()}})
S.keys.register({key:'Mod+Enter',scope:'attendance',label:'Confirm the day',run:confirmDay})
for(const[key,step]of /** @type {[string,number][]} */([['ArrowDown',1],['ArrowUp',-1]]))S.keys.register({key,scope:'attendance',label:step>0?'Next class':'Previous class',when:e=>!!rowOf(e),run:e=>{const list=/** @type {HTMLElement[]} */([...host.querySelectorAll('.f06-class')]);list[list.indexOf(rowOf(e))+step]?.focus()}})

// ---------- Other features ----------

S.actions.register('course',c=>c.archived?[{id:'f06-restore',label:'Restore',run:()=>archive(c.id,false)}]:[
 {id:'f06-sync',label:'Sync with portal',run:()=>openSync([c.id])},{id:'f06-next',label:'Show on schedule',run:()=>showNext(c.id)},{id:'f06-extra',label:'Add an extra class',run:()=>extraClass(c.id,{date:today()})},{id:'f06-plan',label:'Plan absence',run:()=>planAbsence()},
 linked(c)?{id:'f06-unlink',label:'Unlink from Schedule',run:()=>setLink(c.id,false)}:(c.scheduleLink||matches(c).length)&&{id:'f06-link',label:'Link to Schedule',run:()=>setLink(c.id,true)},
 {id:'f06-up',label:'Move up',disabled:courses()[0]?.id===c.id,run:()=>moveCourse(c.id,courses().findIndex(x=>x.id===c.id)-1)},{id:'f06-down',label:'Move down',disabled:courses().at(-1)?.id===c.id,run:()=>moveCourse(c.id,courses().findIndex(x=>x.id===c.id)+1)},{id:'f06-archive',label:'Archive',run:()=>askArchive(c.id)},{id:'f06-delete',label:'Delete',danger:true,run:()=>remove(c.id)}])
const blockClass=b=>dayOf(b.date).find(c=>c.blockId===(b.blockId||b.id)&&c.courseId!=null)
S.actions.register('block',b=>{
 const c=b.kind==='class'&&b.date&&blockClass(b);if(!c||c.suspended)return[]
 return[b.date<=today()&&{id:'f06-mark',label:c.mark?'Change attendance':'Mark attendance',run:()=>{S.open({feature:'attendance'});goDay(b.date)}},b.date>=today()&&!c.mark&&!planFor(b.date,c.blockId)&&{id:'f06-plan',label:'Plan absence',run:()=>planAbsence({date:b.date,blockId:c.blockId})}]
})
S.facts.register('block','attendance',b=>{
 if(b.kind!=='class'||!b.date)return[]
 const c=blockClass(b);if(!c)return[]
 if(c.mark)return{text:WORD[c.mark.type],open:'course:'+c.courseId}
 if(b.date<today())return[]
 const own=course(c.courseId)
 if(planFor(b.date,c.blockId))return{text:'Planned absence',open:'course:'+c.courseId}
 return needed(own).some(x=>x.id===c.id&&x.date===c.date)?{text:'Attend',tone:'warn',open:'course:'+c.courseId,why:codeOf(own)+' '+outlook(own).text}:[]
})
S.facts.register('course','attendance',c=>{
 if(c.archived)return[]
 const o=outlook(c)
 return o.risk&&!quietRisk(c.id)?{key:riskKey(c.id),text:codeOf(c)+' '+pctText(o.pct,o.goal)+'. '+o.text,tone:'warn',open:'course:'+c.id}:[]
})
S.onOpen('attendance',target=>{if(target.kind==='course'&&target.record)openCourse(target.id);else if(target.date)goDay(target.date);else draw()})
S.commands.register({id:'f06-absence',title:'Plan absence',words:'miss class leave skip attendance',run:()=>{S.open({feature:'attendance'});planAbsence()}})
S.commands.register({id:'f06-sync',title:'Sync attendance with portal',words:'ums attendance duty',run:()=>{S.open({feature:'attendance'});openSync(courses().map(c=>c.id))}})
S.commands.register({id:'f06-archived',title:'Archived courses',words:['archive hub','attendance archive','restore course'],preview:()=>archivedCount()?plural(archivedCount(),'course')+' in Attendance':'None in Attendance',run:openArchive})
// Uses the same class matching as the check-in, so old-timetable days and moved classes are not asked for twice.
P.unmarkedClasses=(date=today())=>{
 const now=new Date(),m=now.getHours()*60+now.getMinutes()
 return dayOf(date).filter(c=>waiting(c)&&!c.skipped&&(date<today()||c.start==null||c.start<=m)).map(c=>({...(P.block(date,c.blockId)||{id:c.id,activity:c.name,title:c.title,start:c.start,end:c.end,time:c.time,kind:'class'}),subjectId:c.subjectId||subjectOf(course(c.courseId)||{}),courseId:c.courseId}))
}
const publicNumbers=id=>{const c=course(id);if(!c)return null;const n=numbers(c);return{...n,percent:n.pct,held:n.H,missed:n.H-n.P}}
S.attendance={percent,budget,recovery,outlook:id=>outlook(course(id)),numbers:publicNumbers,day:dayOf,unmarkedDays:pastDays,mark:markCourse,openCheckIn,planAbsence,sync:openSync}

// ---------- Names older code calls ----------

const $=id=>/** @type {any} */(document.getElementById(id))
const atIndex=(id,i)=>course(id)?.history?.[i]?.id
const editAt=edit=>{const el=host.querySelector('[data-edit="'+edit+'"]');if(el){el.closest('details')?.setAttribute('open','');ui.edit(el)}}
const dayRow=i=>{const log=attendanceState.dayLog?.[shown()]?.classes||[];return log[i]}
Object.assign(window,{
 renderAttendanceCheckIn:queue,renderTrackedSubjects:queue,renderSubjectRail:queue,renderArchiveHub:queue,renderMilestoneSection:()=>'',disableAllUndoButtons:queue,enableAllUndoButtons:queue,attSetRailActive(){},ttMakeupClose(){},attDutyPickerClose(){},closeArchiveHub(){},ttCancelPick(){view.draft={};draw()},
 updateAttendancePreview(){
  const p=$('presentCount').valueAsNumber,h=$('totalCount').valueAsNumber,g=$('goalPercent').valueAsNumber,ok=Number.isSafeInteger(p)&&Number.isSafeInteger(h)&&p>=0&&h>=p&&Number.isFinite(g)&&g>=0&&g<=100
  $('attendancePreview').textContent=!ok?'Enter whole class counts and a goal from 0 to 100%. Attended cannot exceed held.':h?pctText(percent(p,h))+' attendance · '+(100*p/h>=g?'at or above':'below')+' your '+g+'% goal':'No classes yet. Your attendance will update as you check in.'
  $('attendancePreview').classList.toggle('invalid',!ok)
  return ok
 },
 trackSubject(){
  const name=$('subjectName').value.trim();if(!name)return void addCourse()
  if(!/** @type {any} */(window).updateAttendancePreview())return showToast('Check the attendance counts and goal','error')
  if(sameName(name))return showToast('This course is already tracked','info')
  const[code,...title]=name.split(':')
  addCourses([{code,title:title.join(':'),present:$('presentCount').valueAsNumber,held:$('totalCount').valueAsNumber,goal:$('goalPercent').valueAsNumber}])
  $('subjectName').value='';$('presentCount').value=$('totalCount').value='0'
 },
 undoLastAttendance(id=null){
  if(id==null)return void(lastMine()?lastMine().undo():showToast('Nothing to undo','info'))
  const h=course(id)?.history?.at(-1);if(!h)return showToast('No mark to undo for this course','info')
  removeHistory(id,h.id)
 },
 ttShiftCheckInDate:n=>goDay(P.addDays(shown(),n)),ttJumpToToday:()=>goDay(today()),ttOpenMakeup:()=>extraClass(),ttSaveMakeup:()=>extraClass(),ttRemoveMakeup:(d,slot)=>(attendanceState.dayLog?.[d]?.classes||[]).some(r=>r.slot===slot)?showToast('Unmark this class first','info'):void removeExtra(d,slot),
 ttMarkExtra(slot,type){const c=dayOf(shown()).find(x=>x.slot===slot&&!x.mark);if(c)saveMarks([{cls:c,type}],extraName(c.courseId,c.date)+' marked')},
 ttAddClass(wd,id){const c=course(id);if(c)editOld(wd,oldName(wd,{course:c})+' added',(rows,slot)=>[...rows,{id:c.id,slot}])},ttRemoveClass:(wd,i)=>void removeOld(wd,i),ttEditRoom:(wd,i)=>editAt('f06o:'+wd+'~'+i+':room'),ttEditTime:(wd,i)=>editAt('f06o:'+wd+'~'+i+':time'),ttToggleEditor(){const d=host.querySelector('details[data-key=old]');if(d)d.toggleAttribute('open')},
 ttApplyOne(c,type,meta={}){settle(c);putMark({...attendanceState,dayLog:{}},c,type,meta)},attAddResult(c,type){settle(c);c.currentPresent+=type==='present'?1:0;c.currentTotal+=heldBy(type);settle(c)},attRemoveResult(c,type){settle(c);c.currentPresent-=type==='present'?1:0;c.currentTotal-=heldBy(type);settle(c)},attUsedUpcoming:(c,h)=>!!h?.fut,
 attReclassify(c,i,type){const h=c.history?.[i];if(h)correct(attendanceState,c,[h],recFor(attendanceState,c,h)?.rec,type)},ttFindHistory:(c,key,rec,log)=>c.history.indexOf(rowsFor(c,key,rec,log)[0]),ttSyncDayLog(c,h,from,to){const hit=recFor(attendanceState,c,{...h,type:from});if(hit&&hit.rec.type!==to)retype(hit.rec,to)},
 ttEditRec(i){const r=dayRow(i);if(r)host.querySelector('.f06-class.marked')?.focus()},ttSetRecordType(i,type){const r=dayRow(i);if(r)correctRow(shown(),r,type)},
 ttMarkAllDuty(){for(const c of dayOf(shown()).filter(open))(view.draft[c.date]??={})[c.id]='duty';draw()},ttStartPick:()=>draw(),ttSetChoice(slot,type){const c=dayOf(shown()).find(x=>x.slot===slot);if(c)choose(c.id,type)},
 ttMarkDay(allPresent){const rows=dayOf(shown()).filter(c=>open(c)&&c.courseId!=null);confirmRows(allPresent?rows.map(cls=>({cls,type:'present'})):ready(rows))},ttUndoDay:()=>void undoMarks(shown()),
 attScrollToOverall:()=>host.scrollIntoView(),attScrollToSubject:id=>id==='overall'?host.scrollIntoView():openCourse(id),syncSubjectWithUMS:id=>openSync([id]),
 markPresent:id=>markCourse(id,null,'present'),markAbsent:id=>markCourse(id,null,'absent'),markDutyLeave:id=>markCourse(id,null,'duty'),attOpenDutyPicker:c=>openCourse(c.id),attAbsenceToDuty(id,i){const row=atIndex(id,i);if(row)correctHistory(id,row,'duty')},
 addFutureClasses(id){openCourse(id);editAt('f06c:'+id+':upcoming')},removeFutureClasses(id){openCourse(id);editAt('f06c:'+id+':upcoming')},
 moveSubject(id,dir){const i=courses().findIndex(c=>c.id===id),to=i+(dir==='up'||dir<0?-1:1);if(i>=0&&to>=0&&to<courses().length)moveCourse(id,to)},
 openArchiveHub:openArchive,archiveSubject:id=>void askArchive(id),restoreSubject:id=>void archive(id,false),deleteSubject:id=>void remove(id),deleteArchivedSubject:id=>void remove(id),
 restoreDeletedSubject(c,i){if(!course(c.id))commit(codeOf(c)+' restored',s=>{s.subjects.splice(i,0,c)})},
 calculateMultiThresholdSkips:(p,h,left,goal)=>[...new Set([90,85,80,75,...(goal>0&&goal<=100?[goal]:[])])].sort((a,b)=>b-a).map(threshold=>{const skip=h?Math.max(0,left?Math.min(left,budget(p,h,left,threshold)):Math.floor(100*p/threshold-h+1e-9)):0,must=h?recovery(p,h,threshold):0;return{threshold,canSkip:skip,mustAttend:must,status:!h?'no-data':left&&budget(p,h,left,threshold)<0?'impossible':must?'need-attend':'can-skip',isCustomGoal:threshold===goal}}),
 calculateClassesNeededForMilestones:(p,h,left)=>[75,80,85,90].map(milestone=>{const needed=h?recovery(p,h,milestone):0;return{milestone,needed,status:!h?'good':!needed?'achieved':left>0&&percent(p+left,h+left)<milestone?'impossible':'needed',currentPct:h?100*p/h:0}}),
 ttClassesOn:key=>dayOf(key).filter(c=>c.courseId!=null&&!c.suspended).map(c=>({subjectId:c.courseId,name:course(c.courseId)?.name||c.name,slot:c.slot,time:c.time,kind:c.kind,room:c.room,...(c.source==='makeup'&&{makeup:true})}))
})

// ---------- Startup ----------

// Links each course to its registry subject once, when the code matches exactly.
function linkSubjects(){
 const link=list=>{let n=0;for(const c of list||[])if(!c.subjectId){const r=S.subjects.resolve(codeOf(c));if(r.match==='exact'){c.subjectId=r.id;n++}}return n}
 link(attendanceState.subjects);linkWeek(attendanceState)
 // The stored copy is read directly, because the page may load its own copy later.
 const stored=S.read(KEY,null)
 if(link(stored?.subjects)+linkWeek(stored))try{S.quietly(()=>S.write(KEY,stored))}catch(error){console.warn('[Study] course links not saved',error)}
}
// Runs once on records saved before the link existed. Courses that Schedule classes already matched stay matched.
function linkWeek(state){
 if(!state||state.scheduleLinkV)return 0
 const list=[...Object.values(S.read('scheduleState_v4',{})?.slotsByDay||{}).flat(),...Object.values(S.read('study_schedule_dates_v1',{})?.days||{}).flatMap(d=>d?.blocks||[])].filter(isClass)
 const chosen=new Set(Object.values(state.blockPrefs||{}).map(p=>p?.courseId))
 for(const c of state.subjects||[])if(!c.scheduleLink&&(chosen.has(c.id)||list.some(b=>fits(c,b))))c.scheduleLink='on'
 state.scheduleLinkV=1
 return 1
}
linkSubjects()
const WATCH=[KEY,'scheduleState_v4','study_schedule_dates_v1','study_term_v1','study_subjects_v1','marksState_v1','study_links_v1','exams_v1']
S.on(WATCH,queue)
S.onRefresh(WATCH,keys=>{if(keys.includes(KEY))linkSubjects();queue()})
let lastDay=today();S.tick(()=>{if(lastDay!==today()){lastDay=today();view.date='';queue()}})
document.addEventListener('studyview',()=>{if(visible()&&(stale||drawnAt!==ui.minute()))draw()})
draw()
if(!visible())ui.prepare(()=>{if(stale)draw(true)})
})()
