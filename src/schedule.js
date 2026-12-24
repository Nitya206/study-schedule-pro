// The week, what happens on each date, and a plan for the free time in it.
;(()=>{
if(!Study.replaced.has('F02'))return
const S=Study,P=S.planner,K=S.kit,ui=S.ui,esc=ui.esc,host=S.host('F02')
const DATES='study_schedule_dates_v1',LINKS='study_links_v1'
const DAY=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],key=w=>DAY[w].toLowerCase()
const KINDS={class:'Class',study:'Study',revision:'Revision',break:'Break',buffer:'Buffer',other:'Other',exam:'Exam',marker:'Exam'},CLASS={L:'Lecture',P:'Lab',T:'Tutorial'}
const TYPES=[['class','Class'],['class:L','Lecture'],['class:P','Lab'],['class:T','Tutorial'],['study','Study'],['revision','Revision'],['break','Break'],['buffer','Buffer'],['other','Other']]
const phone=matchMedia('(max-width:560px)'),touch=matchMedia('(pointer:coarse)')
const today=()=>localDate(),weekday=date=>S.parseDay(date).getDay(),now=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()}
const every=date=>'Every '+DAY[weekday(date)],short=date=>ui.date(date),dur=m=>ui.hours(m*60)
const span=b=>b.start==null?'All day':P.clock(b.start)+(b.end==null?'':'–'+P.clock(b.end))
const plain=b=>P.clock(b.start)+(b.end==null?'':'-'+P.clock(b.end))
const name=b=>b.title||b.activity||KINDS[b.kind]||'Block'
const id=(date,b)=>date+'~'+b.id
const mine=b=>b.origin==='weekly'||b.origin==='dated'
// A buffer is named by what it is used for on that date.
const USE={break:'Break',study:'Study',hobby:'Free time'}
const bufferName=b=>P.typeLabel({kind:'buffer',buffer:b.buffer==='hobby'?'free':b.buffer})
const typeName=b=>b.kind==='class'?CLASS[b.classType]||'Class':b.kind==='buffer'?bufferName(b):KINDS[b.kind]||'Other'
const unnamed=b=>b.kind==='buffer'&&/^buffer$/i.test(name(b))
const called=b=>unnamed(b)&&USE[b.buffer]||name(b)
const label=b=>b.title||S.subjects.get(b.subjectId)?.code||b.activity||KINDS[b.kind]||'Block'
const listed=words=>words.length<3?words.join(' and '):words.slice(0,-1).join(', ')+' and '+words.at(-1)
const find=ref=>{const i=ref.indexOf('~'),date=ref.slice(0,i);return{date,b:P.block(date,ref.slice(i+1))}}
const ends=t=>t.end==null?null:t.end<=t.start?t.end+1440:t.end
const past=(date,b)=>b.end!=null&&(date<today()&&!(b.end>1440&&P.addDays(date,1)===today()&&b.end-1440>now())||date===today()&&b.end<=now())
const live=(date,b)=>{const c=P.current();return!!c&&c.id===b.id&&c.date===date}
const moved=b=>b.patternTime&&b.patternTime!==plain(b)
const nextDay=(start,end)=>end!=null&&end<=start||end>1440?', ends next day':''
// Says what a new time changes: the end alone, the start, or both.
const timeText=(b,t)=>{
 const end=ends(t),same=t.start===b.start&&b.end!=null&&end!=null
 return(same?' now ends '+P.clock(end):' moved to '+P.clock(t.start)+(end!=null&&b.end!=null&&end-t.start!==b.end-b.start?'–'+P.clock(end):''))+(end>1440?', ends next day':'')
}
const movedText=b=>{
 const was=storedTime(b.patternTime);if(!was)return'Moved'
 const end=ends(was),start=(b.start+1440)%1440
 return start===was.start&&b.end!=null&&end!=null?'Now ends '+P.clock(b.end):'Moved from '+P.clock(was.start)+(end!=null&&b.end!=null&&end-was.start!==b.end-b.start?'–'+P.clock(end):'')
}
const weekDays=date=>{const from=S.week(S.parseDay(date)).from;return Array.from({length:7},(_,i)=>P.addDays(from,i))}
const inWeekText=()=>weekDays(st.date).includes(today())?'this week':'in the week of '+ui.date(weekDays(st.date)[0],{day:'numeric',month:'short'})
const hub=t=>t.ritual||t.zen||t.sleep||t.shopping||t.budget

/** @type {any} */
const st={date:today(),day:today(),view:'list',add:null,last:null,repeat:'week',line:'',keep:new Set(),note:'',plan:null,filter:'',pulse:''}
try{st.view=sessionStorage.getItem('f02-view')||'list'}catch{}

// ---------- Stored blocks ----------

const dated=()=>S.read(DATES,{days:{}})
const change=(date,b,name)=>dated().days?.[date]?.[name]?.[b.id]
/** The weekday whose pattern holds this block, and its place there. */
const place=(date,blockId)=>{
 const d=P.on(date)
 for(const w of [d.weekday,d.classWeekday,0,1,2,3,4,5,6]){const index=P.weekly(w).findIndex(x=>x.id===blockId);if(index>=0)return{weekday:w,index,slot:P.weekly(w)[index],key:key(w)+'-'+index}}
 return null
}
const everyOf=(date,b)=>'Every '+DAY[place(date,b.id)?.weekday??weekday(date)]
const lower=text=>text[0].toLowerCase()+text.slice(1)
const save=(date,b,fields,options)=>{
 if(b.origin==='dated')return P.saveBlock({date},{...dated().days[date].blocks.find(x=>x.id===b.id),...fields},options)
 const at=place(date,b.id);return P.saveBlock({weekday:at.weekday},{...at.slot,...fields},options)
}
const editMeta=fn=>{const all=structuredClone(dated());all.days??={};fn(all);S.write(DATES,all)}

// The newest notice gets more choices beside Undo.
function offer(choices){
 const toast=document.querySelector('#toastContainer .toast:last-child'),undo=toast?.querySelector('.toast-action');if(!undo)return
 for(const c of choices.filter(Boolean)){
  const el=/** @type {HTMLButtonElement} */(undo.cloneNode());el.textContent=c.label
  el.onclick=e=>{e.stopPropagation();toast.remove();c.run()}
  undo.before(el)
 }
}
const changed=(date,b,what)=>{st.pulse='block:'+id(date,b);if(b.origin==='weekly')offer([{label:everyOf(date,b),run:()=>always(date,b.id,what)}])}

function always(date,blockId,what){
 const b=P.block(date,blockId),at=b&&place(date,blockId);if(!at)return
 S.undo.run((what==='skip'?name(b)+' skipped':what==='buffer'?name(b)+' used for '+(USE[b.buffer]||'nothing').toLowerCase():name(b)+(movedText(b).startsWith('Now')?' ends '+P.clock(b.end):' moved to '+P.clock(b.start)))+' '+lower(everyOf(date,b)),()=>{
  if(what==='shift'){
   delete adjustments[at.key]
   P.saveBlock({weekday:at.weekday},{...at.slot,time:plain(b)});P.change(date,blockId,{shift:null})
  }else{
   if(what==='skip')skippedSlots[at.key]=true
   else bufferChoices[at.key]=b.buffer
   saveScheduleState()
   P.change(date,blockId,what==='skip'?{skip:null}:{buffer:null})
   editMeta(all=>{all.confirmed={...all.confirmed,[blockId]:true}})
  }
 })
 st.pulse='block:'+date+'~'+blockId;queue()
}
function setTime(date,b,text){
 const time=text.replace('–','-'),message=name(b)+timeText(b,parseTime(time))+' on '+short(date)
 if(b.origin==='dated')return save(date,b,{time},{message})
 const at=place(date,b.id),r=P.change(date,b.id,{shift:time===at.slot.time&&!adjustments[at.key]?null:time},{message})
 if(r.ok&&time!==at.slot.time)changed(date,b,'shift')
 return r
}
const pattern=b=>P.mins(String(b.patternTime||b.time).split('-')[0])
const canShift=(b,by)=>b.start!=null&&b.adjustable!==false&&(b.origin==='dated'?b.start+by>=0&&b.start+by<1440:Math.abs(b.start+by-pattern(b))<=60&&b.start+by>=0&&b.start+by<1440)
function shift(date,b,by){
 if(!canShift(b,by))return showToast(b.adjustable===false?'Moving is off for this block':'Buttons move a block up to 60 min from its usual time. Type an exact time to go further.','info')
 setTime(date,b,plain({start:b.start+by,end:b.end==null?null:b.end+by}))
}
// The end moves alone, on this date only.
const canExtend=(b,by)=>b.start!=null&&b.end!=null&&b.adjustable!==false&&b.end-b.start+by<1440
function extend(date,b,by){
 if(!canExtend(b,by))return showToast(b.adjustable===false?'Moving is off for this block':'A block has to be shorter than 24 hours','info')
 setTime(date,b,plain({start:b.start,end:b.end+by}))
}
function skip(date,b,reason='skip'){
 if(b.skippable===false)return showToast('Skipping is off for this block','info')
 const r=P.change(date,b.id,{skip:reason});if(r.ok)changed(date,b,'skip')
}
function restore(date,b){
 if(change(date,b,'skips'))P.change(date,b.id,{skip:null})
 else{const at=place(date,b.id);if(at)S.undo.run(name(b)+' restored '+lower(everyOf(date,b)),()=>{delete skippedSlots[at.key];saveScheduleState()})}
 st.pulse='block:'+id(date,b);queue()
}
const weeklySkip=(date,b)=>b.state==='skipped'&&!change(date,b,'skips')
const toggleSkip=(date,b)=>b.state==='skipped'?restore(date,b):skip(date,b)
// What still points at a block: changes for a date, task links and its class settings.
// Outcomes up to today and attendance marks are history, so they are not listed.
const prefOf=blockId=>{const p=attendanceState.blockPrefs?.[blockId];return p&&(p.tracked===false||p.units||p.courseId!=null)?p:null}
const linksTo=blockId=>S.links.all().filter(l=>!l.off&&[l.from,l.to].some(e=>e?.kind==='block'&&String(e.id).endsWith('~'+blockId)))
function tail(blockId){
 const runs=(P.term.current()?.overrides||[]).filter(o=>o.blockId===blockId).length
 const changes=Object.entries(dated().days||{}).reduce((n,[d,x])=>n+['skips','shifts','buffers'].filter(f=>x[f]?.[blockId]!==undefined).length+(d>today()&&x.outcomes?.[blockId]?1:0),runs)
 return{changes,links:linksTo(blockId).length,pref:!!prefOf(blockId)}
}
const tailText=t=>[t.changes&&ui.plural(t.changes,'change for one date','changes for one date'),t.links&&ui.plural(t.links,'link to a task or topic','links to tasks and topics'),t.pref&&'its class settings'].filter(Boolean)
/** Clears what `tail` counts. Runs inside the undo of the removal. */
function forget(ids){
 if(!ids.length)return
 const gone=new Set(ids),hit=e=>e?.kind==='block'&&gone.has(String(e.id).split('~')[1])
 for(const o of [...(P.term.current()?.overrides||[])])if(gone.has(o.blockId))P.term.setOverride(o.date,{blockId:o.blockId})
 const all=structuredClone(dated());let touched=false
 for(const[d,x]of Object.entries(all.days||{})){
  for(const f of ['skips','shifts','buffers',...(d>today()?['outcomes']:[])])for(const k of Object.keys(x[f]||{}))if(gone.has(k)){delete x[f][k];touched=true;if(!Object.keys(x[f]).length)delete x[f]}
  if(!Object.keys(x).length)delete all.days[d]
 }
 if(touched)S.write(DATES,all)
 const links=S.links.all(),left=links.filter(l=>l.off?!String(l.key).split(/[:+~]/).some(k=>gone.has(k)):!hit(l.from)&&!hit(l.to))
 if(left.length!==links.length)S.write(LINKS,left)
 if(ids.some(x=>attendanceState.blockPrefs?.[x])){
  attendanceState={...attendanceState,blockPrefs:Object.fromEntries(Object.entries(attendanceState.blockPrefs).filter(([k])=>!gone.has(k)))}
  saveAttendanceState()
 }
}
function remove(date,b){
 const also=tailText(tail(b.id))
 S.undo.run(name(b)+(b.start==null?'':' '+plain(b))+' deleted '+(b.origin==='weekly'?lower(everyOf(date,b)):'on '+short(date))+(also.length?', with '+listed(also):''),()=>{
  P.removeBlock(b.origin==='weekly'?{weekday:place(date,b.id).weekday,id:b.id}:{date,id:b.id});forget([b.id])
 })
}
function makeWeekly(date,b){
 S.undo.run(name(b)+' added '+lower(every(date)),()=>{const raw=dated().days[date].blocks.find(x=>x.id===b.id);P.removeBlock({date,id:b.id});P.saveBlock({weekday:weekday(date)},raw)})
}
function onlyOnce(date,items){
 S.undo.run('Added on '+short(date)+' only',()=>{for(const x of items){P.removeBlock({weekday:x.weekday,id:x.block.id});P.saveBlock({date},x.block)}})
}
function duplicate(date,b){
 const len=b.end==null?0:b.end-b.start,g=len&&P.gaps(date,{from:b.end,min:len})[0],start=g?g.start:b.end??b.start
 const{slotNo,seriesId,id:_,...raw}=b.origin==='dated'?dated().days[date].blocks.find(x=>x.id===b.id):place(date,b.id).slot
 const r=P.saveBlock({date},{...raw,source:'student',time:plain({start,end:len?start+len:null})},{message:name(b)+' copied to '+P.clock(start)+' on '+short(date)})
 if(r.ok){st.pulse='block:'+date+'~'+r.block.id;offer([{label:every(date),run:()=>makeWeekly(date,P.block(date,r.block.id))}])}
}
function moveDate(date,b,to){
 if(!to||to===date)return
 const r=S.undo.run(name(b)+' moved to '+short(to),()=>{
  const raw=dated().days[date].blocks.find(x=>x.id===b.id),old=id(date,b),next=to+'~'+b.id
  P.removeBlock({date,id:b.id});P.saveBlock({date:to},raw)
  const swap=e=>e?.kind==='block'&&e.id===old?{...e,id:next}:e
  S.write(LINKS,S.links.all().map(l=>({...l,...(l.from&&{from:swap(l.from)}),...(l.to&&{to:swap(l.to)})})))
 })
 if(!r.ok)return queue()
 st.date=to;st.pulse='block:'+to+'~'+b.id;draw()
}
const seriesDays=(date,b)=>{const own=place(date,b.id);return[0,1,2,3,4,5,6].filter(w=>w===own?.weekday||b.seriesId&&P.weekly(w).some(x=>x.seriesId===b.seriesId))}
function repeatOn(date,b,w){
 const at=place(date,b.id),days=seriesDays(date,b)
 if(days.includes(w)){
  if(days.length===1)return showToast('Use Delete to remove the last day','info')
  const target=w===at.weekday?b.id:P.weekly(w).find(x=>x.seriesId===b.seriesId).id
  const also=tailText(tail(target))
  return S.undo.run(name(b)+' removed from every '+DAY[w]+(also.length?', with '+listed(also):''),()=>{P.removeBlock({weekday:w,id:target});forget([target])})
 }
 S.undo.run(name(b)+' added every '+DAY[w],()=>{
  const seriesId=b.seriesId||S.uid('sr-'),{id:_,slotNo,...raw}=at.slot
  if(!b.seriesId)P.saveBlock({weekday:at.weekday},{...at.slot,seriesId})
  P.saveBlock({weekday:w},{...raw,seriesId})
 })
}
function start(date,b){
 const left=live(date,b)?Math.max(5,(b.date===today()?b.end:b.end-1440)-now()):b.end-b.start
 const minutes=Math.min(180,left),taskId=S.links.for('block',id(date,b),'task-block')[0]?.other.id
 if(S.session?.start)return S.session.start({subjectId:b.subjectId,taskId,blockId:b.id,minutes,origin:'block:'+id(date,b),go:true})
 window.v8StartSession(S.subjects.get(b.subjectId)?.code||'Other',minutes,true)
}
const classOn=(date,b,on)=>{const r=P.term.setOverride(date,{blockId:b.id,runs:on});st.pulse='block:'+id(date,b);queue();return r}

// ---------- Editing in place ----------

// One typed clock time. It is fixed with am or pm, a leading zero or an hour past 12. Otherwise it can mean morning or afternoon.
const clockOf=text=>{
 const m=/^(\d{1,2})(?::?(\d{2}))?\s*([ap])?m?$/i.exec(String(text).trim());if(!m)return null
 const h=+m[1],n=+(m[2]||0),half=m[3]?.toLowerCase();if(n>59||h>23||half&&(h<1||h>12))return null
 return{h,n,half,bare:!m[2]&&!half,fixed:!!half||m[1][0]==='0'||h>12,at:(half?h%12+(half==='p'?12:0):h)*60+n}
}
/** Reads a start and an end together, because each says what the other means. */
const readSpan=(from,to)=>{
 const a=clockOf(from),noon=a&&!a.fixed&&a.h<7;if(!a)return null
 // 02:00 is the way to write a night hour.
 if(to==null)return{start:a.at+(noon&&a.bare?720:0),end:null}
 const z=clockOf(to);if(!z)return null
 const flip=t=>(t+720)%1440,len=(s,e)=>(e-s+1440)%1440
 let start=a.at,end=z.at
 if(a.h===z.h&&a.n===z.n&&!(a.fixed&&z.fixed))return{start,end:start,same:true}
 // The am or pm of the end counts for a plain start too, so 11-1am starts at 23:00.
 if(!a.fixed&&z.fixed&&(z.half||noon)){const other=len(flip(start),end);if(other&&other<len(start,end))start=flip(start)}
 else if(noon&&!z.fixed)start=flip(start)
 // With no am, pm or 24-hour form, the end is the first such time after the start, so 6:00-10:00 is 18:00 to 22:00 and never lasts more than 12 hours.
 if(!z.fixed&&(!a.fixed||a.half)){if(len(start,end)>720)end=flip(end)}
 // After a 24-hour start, 10:00 to 12:00 are read as written. A smaller hour means whichever comes first.
 else if(!z.fixed&&end<=start&&(z.bare||z.h<10)&&len(start,flip(end))&&len(start,flip(end))<len(start,end))end=flip(end)
 return{start,end,same:start===end,shifted:!a.half&&start!==a.at,half:z.half}
}
const split=text=>String(text).trim().split(/\s*(?:-|–|to)\s*/i)
const spanOf=text=>{const parts=split(text);return parts.length>2?null:readSpan(parts[0],parts[1])}
const parseTime=text=>{const t=spanOf(text);return!t||t.same?null:{start:t.start,end:t.end}}
// A stored time is read as written. Only an older form, such as 9:00 AM, is read like a typed one.
const storedTime=text=>{
 const parts=String(text||'').split('-').map(P.mins)
 return parts[0]==null||parts.length>2||parts.length===2&&(parts[1]==null||parts[0]===parts[1])?parseTime(text):{start:parts[0],end:parts[1]??null}
}
/** The code a typed subject means, such as 205 for CSE205. */
const codeOf=text=>{
 if(/^other$/i.test(text.trim()))return'Other'
 const chip=S.capture.read(text+' 9-10',{context:'block'})[0]?.chips.find(c=>c.type==='subject')
 return chip?.state==='sure'?S.subjects.get(chip.value)?.code:S.subjects.byCode(text)?.code
}
const TIME='Use a time such as 9-10 or 09:30-10:30',SAME='The end time is the same as the start time'
const sameTimes=text=>!!spanOf(text)?.same
const timeProblem=text=>parseTime(text)?'':sameTimes(text)?SAME:TIME
const rec=ref=>find(ref).b||{}
const setField=(ref,fields)=>{
 const{date,b}=find(ref);if(!b)return
 save(date,b,fields)
 if(b.origin!=='weekly')return
 showToast(name(b)+' changed '+lower(everyOf(date,b)))
 const days=seriesDays(date,b)
 if(days.length>1)setTimeout(()=>offer([{label:'All '+days.length+' days',run:()=>S.undo.run(name(b)+' changed on all its days',()=>{for(const w of days)for(const x of P.weekly(w))if(x.seriesId===b.seriesId)P.saveBlock({weekday:w},{...x,...fields})})}]))
}
const subjectFields=(b,code)=>{
 const next=code&&code!=='Other'?S.subjects.byCode(code):null
 if(!next)return{subjectId:undefined,activity:b.title||KINDS[b.kind],title:undefined}
 const own=!b.subjectId&&b.activity&&!b.title&&b.activity!==KINDS[b.kind]&&S.subjects.resolve(b.activity).id!==next.id?b.activity:b.title
 return{subjectId:next.id,activity:next.code,title:own}
}
const typeFields=v=>{const[kind,classType]=v.split(':');return{kind,type:undefined,classType}}
// A block named only by its old type takes the new type as its name.
const typeChange=(b,v)=>{
 const next=typeFields(v),was=[KINDS[b.kind],typeName(b)].map(x=>String(x).toLowerCase())
 return{...next,...(!b.subjectId&&!b.title&&was.includes(String(b.activity||'').trim().toLowerCase())&&{activity:KINDS[next.kind]})}
}
const nameFields=(b,v)=>b.subjectId?{title:v||undefined}:{title:undefined,activity:v||KINDS[b.kind]}
ui.editable('block',{
 time:{label:'Time',required:true,get:ref=>span(rec(ref)),validate:timeProblem,set:(ref,v)=>{
  const{date,b}=find(ref),t=parseTime(v),text=plain(t),message=name(b)+timeText(b,t)+' on '+short(date)
  if(b.origin==='dated'){save(date,b,{time:text});showToast(message);return}
  const at=place(date,b.id);P.change(date,b.id,{shift:text===at.slot.time&&!adjustments[at.key]?null:text});showToast(message)
  if(text!==at.slot.time)setTimeout(()=>changed(date,b,'shift'))
 }},
 subject:{label:'Subject',required:true,get:ref=>S.subjects.get(rec(ref).subjectId)?.code||'Other',validate:v=>codeOf(v)?'':S.subjects.list().length?'Use a subject code, such as '+S.subjects.list()[0].code:'Add this subject first',set:(ref,v)=>setField(ref,subjectFields(rec(ref),codeOf(v)))},
 title:{label:'Name',maxlength:80,get:ref=>name(rec(ref)),set:(ref,v)=>setField(ref,nameFields(rec(ref),v))},
 room:{label:'Room',maxlength:40,get:ref=>rec(ref).room||'',set:(ref,v)=>setField(ref,{room:v||undefined})},
 type:{label:'Type',type:'select',options:TYPES,get:ref=>rec(ref).kind+(rec(ref).classType&&rec(ref).kind==='class'?':'+rec(ref).classType:''),set:(ref,v)=>setField(ref,typeChange(rec(ref),v))}
})

// ---------- Adding ----------

const defaults=()=>{
 const list=P.on(st.date).blocks.filter(b=>mine(b)&&b.end!=null&&b.end<1440),prev=st.last?.date===st.date?st.last:list.at(-1)
 const start=prev?prev.end%1440:540,len=prev?prev.end-prev.start:60
 return{subject:'',start:P.clock(start),end:P.clock(start+len),type:prev?prev.kind+(prev.classType?':'+prev.classType:''):st.last?.kind||'class',problem:''}
}
function openAdd(fields){
 st.add={...(st.draft||defaults()),...fields};st.draft=null
 draw()
 const el=host.querySelector('#f02-name');if(el instanceof HTMLElement){el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'})}
}
function closeAdd(){st.draft=st.add?.subject?st.add:null;st.add=null;draw();/** @type {any} */(host.querySelector('[data-do=add]'))?.focus()}
const target=date=>st.repeat==='week'?{weekday:weekday(date)}:{date}
/** A whole line typed as the name fills the other fields. Days and a room stay in the name until the block is added. */
function fillAdd(){
 const a=st.add,r=S.capture.read(a.subject,{context:'block'})[0];if(!r)return false
 const t=lineTime(r),type=r.chips.find(c=>c.type==='type'),sure=r.chips.some(c=>c.type==='subject'&&c.state==='sure'),cut=[]
 if(t.start||t.length&&sure){
  const was=readSpan(a.start,a.end.trim()||undefined),length=t.length||(was?.end==null?60:(was.end-was.start+1440)%1440||60)
  if(t.start)a.start=t.start
  const from=clockOf(a.start)
  if(t.end)a.end=t.end;else if(from)a.end=P.clock((t.start?P.mins(t.start):was?.start??from.at)+length)
  a.line=true;cut.push(t.chip,t.length&&r.chips.find(c=>c.type==='length'))
 }
 const without=list=>list.filter(Boolean).sort((x,y)=>y.from-x.from).reduce((text,c)=>text.slice(0,c.from)+' '+text.slice(c.to),r.text).replace(/\s+/g,' ').trim()
 // "Study group" keeps its first word. "Break 12-1" and "SKYTEST study" set the type.
 if(type&&(sure||!without([...cut,type]))){a.type=['L','P','T'].includes(type.value)?'class:'+type.value:type.value;if(sure)cut.push(type)}
 if(!cut.some(Boolean))return false
 a.subject=without(cut);return true
}
function readAdd(){
 const a=st.add,r=S.capture.read(a.subject,{context:'block'})[0],first=clockOf(a.start),last=a.end.trim(),t=first&&readSpan(a.start,last||undefined)
 const chip=r?.chips.find(c=>c.type==='subject'),room=r&&S.capture.value(r,'room')
 const{kind,classType}=typeFields(a.type),sid=chip?.state==='sure'?chip.value:null,line=r&&(sid||a.line)?lineDays(r):null,named=(a.line&&r?r.title:a.subject.trim())||''
 let problem='',field='name'
 if(chip?.state==='unclear')problem=chip.why
 else if(line?.when?.state==='unclear')problem=line.when.why
 else if(!a.subject.trim()&&!['break','buffer','other'].includes(kind))problem='Enter a subject or name'
 else if(!first){problem='Enter a start time';field='start'}
 else if(!t){problem='Enter an end time';field='end'}
 else if(t.same){problem=SAME;field='end'}
 return{problem,field,options:chip?.options,days:line?.days,date:line?.when?.value,targets:line?.targets||[target(st.date)],block:{time:t?plain(t):'',kind,classType,subjectId:sid||undefined,title:sid?r.title||undefined:undefined,activity:sid?undefined:named&&named.toLowerCase()!==kind?named:KINDS[kind],room,seriesId:line?.seriesId,adjustable:true,skippable:true}}
}
// Names one block with its time, or up to three different ones.
function addedText(items){
 const one=b=>{const t=storedTime(b.time);return label(b)+' '+b.time+(t?nextDay(t.start,t.end):'')},full=[...new Set(items.map(x=>one(x.block)))],names=[...new Set(items.map(x=>label(x.block)))]
 const weekly=items.every(x=>x.target.weekday!=null),days=[...new Set(items.map(x=>x.target.weekday??x.target.date))]
 const when=weekly?' every '+(days.length>1?listed(days.map(w=>DAY[w].slice(0,3))):DAY[days[0]]):days.length===1&&items[0].target.date?' on '+short(items[0].target.date):''
 return(full.length===1?full[0]:ui.plural(items.length,'block')+(names.length<4?' of '+listed(names):''))+' added'+when
}
function addBlocks(items){
 const made=[],message=addedText(items)
 const r=S.undo.run(message,()=>{for(const x of items){const res=P.saveBlock(x.target,JSON.parse(JSON.stringify(x.block)));if(res.ok)made.push({...x.target,block:res.block})}})
 if(!r.ok)return r
 const here=made.filter(x=>x.weekday===weekday(st.date)||x.date===st.date).at(-1)
 if(here){const t=storedTime(here.block.time);if(t.end!=null)st.last={date:st.date,start:t.start,end:t.end<=t.start?t.end+1440:t.end,kind:here.block.kind,classType:here.block.classType};st.pulse='block:'+st.date+'~'+here.block.id}
 if(made.length===1){const m=made[0];offer([m.date?{label:every(m.date),run:()=>makeWeekly(m.date,P.block(m.date,m.block.id))}:m.weekday===weekday(st.date)&&{label:'Only '+short(st.date),run:()=>onlyOnce(st.date,made)}])}
 return r
}
function commitAdd(){
 fillAdd()
 const r=readAdd()
 if(r.problem){st.add.problem=r.problem;st.add.options=r.options;draw();/** @type {any} */(host.querySelector('#f02-'+r.field))?.focus();return}
 const{type}=st.add
 if(!addBlocks(r.targets.map(target=>({target,block:r.block}))).ok)return
 st.add={...defaults(),type}
 // The caret returns to an empty name field.
 if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
 draw();/** @type {any} */(host.querySelector('#f02-name'))?.focus({preventScroll:true})
}

// A subject code in a typed line: CSE205, cse205 or CSE 205, but not Unit 12.
const CODE=/\b(?:[A-Za-z]{2,6}\d{2,4}|[A-Z]{2,5}[ -]\d{3})[A-Za-z]?\b/
// A typed line becomes one block for each day it names.
const DAYWORD=/^\s*(?:(?:on|by)\s+)?(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*\s*$/i
/** The time a line names, with its chip. The end can come from a length. */
function lineTime(r){
 const chip=r.chips.find(c=>c.type==='time'),v=chip?.value,length=S.capture.value(r,'length');if(!v)return{length}
 const raw=spanOf(r.text.slice(chip.from,chip.to)),cs=P.mins(v.start),ce=P.mins(v.end),lasts=length?P.clock(P.mins(v.start)+length):undefined
 // A line after an evening block can move both times to the evening, and that stays.
 if(!raw||raw.end==null||raw.start===cs&&raw.end===ce||cs===raw.start+720&&ce===raw.end+720)return{start:v.start,end:v.end||lasts,length,chip,shown:chip}
 const time={start:P.clock(raw.start),end:P.clock(raw.end)},night=raw.end<raw.start&&raw.start===cs&&ce===raw.end+720
 return{...time,length,chip,shown:{...chip,state:'assumed',value:time,text:time.start+' to '+time.end,why:night?'Ends the next day. Type '+P.clock(ce)+' for the evening.':raw.half?'The '+raw.half+'m of the end counts for the start too.':'Read as afternoon. Type 02:00 for a night hour.'}}
}
/** The days a line names, or the open day. */
function lineDays(r){
 const when=r.chips.find(c=>c.type==='date'),days=S.capture.value(r,'repeat')?.days||(when?.value&&st.repeat==='week'&&DAYWORD.test(r.text.slice(when.from,when.to))?[weekday(when.value)]:null)
 return{when,days,seriesId:days?.length>1?S.uid('sr-'):undefined,targets:days?days.map(w=>({weekday:w})):[when?.value?{date:when.value}:target(st.date)]}
}
function readLines(){
 let kind=st.last?.kind||'class'
 return S.capture.lines(st.line,{context:'block'}).map(({line,readings})=>{
  const r=readings[0],v=type=>S.capture.value(r,type),type=v('type'),{start,end,chip:clock,shown}=lineTime(r),subject=r.chips.find(c=>c.type==='subject'),{when,days,seriesId,targets}=lineDays(r)
  if(type)kind=['L','P','T'].includes(type)?'class':type
  const problem=!end?'Could not read the time':end===start?SAME:when?.state==='unclear'?when.why:subject?.state==='unclear'?subject.why:!subject&&!st.keep.has(line)&&['class','study','revision'].includes(kind)?'Pick a subject':''
  const block={time:start&&start+'-'+end,kind,classType:['L','P','T'].includes(type)?type:undefined,subjectId:subject?.value||undefined,activity:subject?.value?undefined:r.title||KINDS[kind],title:subject?.value?r.title||undefined:undefined,room:v('room'),seriesId,adjustable:true,skippable:true}
  const chips=r.chips.map(c=>c===when&&days?{...c,text:'Every '+DAY[days[0]]}:c===clock?shown:c)
  const where=days?null:when?.value?null:st.repeat==='week'?every(st.date):short(st.date)
  return{line,reading:{...r,chips},problem,ask:problem==='Pick a subject',kind:type?'':KINDS[kind],where,over:end&&P.mins(end)<P.mins(start)?'Ends next day':'',targets,block}
 })
}
function commitLines(){
 const rows=readLines(),good=rows.filter(r=>!r.problem),bad=rows.filter(r=>r.problem)
 if(good.length&&addBlocks(good.flatMap(r=>r.targets.map(target=>({target,block:r.block})))).ok){st.line=bad.map(r=>r.line).join('\n');st.note=''}
 const box=/** @type {HTMLTextAreaElement} */(host.querySelector('#f02-line'));box.value=st.line;grow(box)
 preview();draw()
 if(bad.length&&!good.length)/** @type {any} */(host.querySelector('.f02-reading.bad button'))?.focus()
}
const grow=box=>{box.rows=Math.min(8,Math.max(1,box.value.split('\n').length))}
function preview(){
 const out=host.querySelector('#f02-preview');if(!out)return
 const rows=st.line.trim()?readLines():[]
 out.innerHTML=(st.note&&rows.length?'<p class="fx-note">'+esc(st.note)+'</p>':'')+rows.map((r,i)=>'<div class="f02-reading'+(r.problem?' bad':'')+'"><div data-line="'+i+'"></div><span class="fx-meta">'+[r.kind,r.where,r.over].filter(Boolean).map(esc).join(' · ')+(r.reading.title?' “'+esc(r.reading.title)+'”':'')+'</span>'+(r.problem?'<strong role="status">'+esc(r.problem)+'</strong>'+(r.ask?K.button('Choose',{small:true,attrs:{'data-pick':i}})+K.button(r.reading.title?'Keep “'+r.reading.title.slice(0,24)+'”':'No subject',{small:true,kind:'quiet',attrs:{'data-keep':i}}):''):'')+'</div>').join('')+
  (rows.length?'<div class="fx-actions">'+K.button('Add '+ui.plural(rows.filter(r=>!r.problem).reduce((n,r)=>n+r.targets.length,0),'block'),{kind:'primary',attrs:{'data-do':'lines',disabled:!rows.some(r=>!r.problem)}})+K.button('Clear',{kind:'quiet',attrs:{'data-do':'clearLine'}})+'</div>':'')
 const lines=st.line.split(/\r?\n/).map(l=>l.trim()).filter(Boolean),replace=(i,text)=>{lines[i]=text;setLine(lines.join('\n'))}
 for(const el of /** @type {any} */(out.querySelectorAll('[data-line]')))ui.chips(el,rows[el.dataset.line].reading,{onChange:text=>replace(+el.dataset.line,text)})
 for(const el of /** @type {any} */(out.querySelectorAll('[data-keep]')))el.onclick=()=>{st.keep.add(rows[el.dataset.keep].line);preview();focusLine()}
 for(const el of /** @type {any} */(out.querySelectorAll('[data-pick]')))el.onclick=()=>{
  // An unknown code in the line gives way to the subject picked for it.
  const row=rows[el.dataset.pick],code=CODE.exec(row.reading.title||'')?.[0]||'',put=x=>replace(+el.dataset.pick,code?row.line.replace(code,()=>x.code):x.code+' '+row.line)
  ui.menu(el,[...S.subjects.list().map(x=>({label:x.code+(x.name?' · '+x.name:''),run:()=>put(x)})),{label:'Add subject…',run:async()=>{const x=await ui.addSubject(code.toUpperCase().replace(/[ -]/g,''));if(x)put(x)}}],'Subject')
 }
}
const focusLine=()=>/** @type {any} */(host.querySelector('#f02-line'))?.focus()
function setLine(text){st.line=text;const box=/** @type {any} */(host.querySelector('#f02-line'));if(box){box.value=text;grow(box)}preview();focusLine()}
const attendanceLines=()=>[1,2,3,4,5,6,0].flatMap(w=>ttClassesFor(w).flatMap(c=>{
 const code=String(c.name).split(':')[0].trim(),at=P.mins(c.time)
 if(at!=null&&P.weekly(w).some(x=>P.mins(String(x.time).split('-')[0])===at))return[]
 return[[code,DAY[w].slice(0,3).toLowerCase(),at==null?'':P.clock(at)+'-'+P.clock(at+60),{L:'lecture',P:'lab',T:'tutorial'}[c.kind]||'class',c.room].filter(Boolean).join(' ')]
}))
function fromAttendance(){
 const lines=attendanceLines();if(!lines.length)return showToast('Every attendance class is on the schedule','info')
 st.repeat='week';st.note='Attendance has no end times, so each class is assumed to last 60 min.';draw();setLine(lines.join('\n'))
}

// ---------- Plan my week ----------

const weekOver=()=>weekDays(st.date)[6]<today()
// Study minutes still ahead in these days, with the rest of a block that runs now. A night block from yesterday counts too.
const ahead=(days,test)=>{
 const clock=now(),last=P.addDays(today(),-1),list=[...(days.includes(today())?[last]:[]),...days.filter(d=>d>=today())]
 return list.flatMap(d=>P.on(d).blocks.filter(b=>P.studies(b)&&b.end!=null&&test(b)).map(b=>{
  const by=d===last?-1440:0;return d>today()?b.end-b.start:Math.max(0,b.end+by-Math.max(b.start+by,clock))
 })).reduce((n,m)=>n+m,0)
}
const under=(subject,days,taken)=>{
 const from=days[0],to=days[6],sid=subject.id
 const planned=ahead(days,b=>b.subjectId===sid)
 const extra=taken.filter(p=>p.item.subjectId===sid).reduce((n,p)=>n+p.end-p.start,0)
 return Math.round(S.targets.week(from,sid).hours*60-S.sessions.total({from,to,subjectId:sid})/60-planned-extra)
}
const taskItem=(r,i)=>{const t=r.task;return{key:'task:'+t.id,kind:'task',ref:{},subjectId:t.subjectId||S.subjects.byCode(t.subject)?.id,title:t.task,minutes:P.left(t),before:t.dueDate?t.dueDate+'T'+(t.dueTime||'23:59'):undefined,tier:r.tier,order:[0,t.dueDate?+t.dueDate.replace(/-/g,''):99999999,-r.points,i],reason:r.factors[0]?.text||'Open task',split:true}}
const planTasks=()=>S.taskOrder().filter(r=>r.group==='next'&&(!hub(r.task)||r.task.estimatedMinutes))
function planItems(){
 const rank={low:0,high:2}
 return[...planTasks().map(taskItem),...P.exams().filter(x=>ui.daysTo(x.date)<=21&&!todos.some(t=>t.examPlanId===x.id&&!t.completed)).flatMap((x,n)=>(x.topics||[]).filter(t=>!t.done).map((t,i)=>
  ({key:'topic:'+t.id,kind:'topic',ref:{examId:x.id},subjectId:x.subjectId||S.subjects.resolve(x.subject).id,title:t.name+' for '+x.name,minutes:P.topicMinutes(t),before:x.date+'T'+(x.time||'08:00'),tier:ui.daysTo(x.date)<=7?3:5,order:[1,n,rank[t.confidence]??1,i],reason:(x.subject||'')+' '+(x.name||'exam')+' '+ui.due(x.date)})))]
}
function makePlan(){
 const days=weekDays(st.date),from=days[0]<today()?today():days[0],to=days[6]
 if(to<today())return showToast('This week is over. Open a later week to plan it.','info')
 const first=P.propose({items:planItems(),from,to})
 const subjects=S.subjects.list().map(x=>({x,left:under(x,days,first.placed)})).filter(r=>r.left>=25).sort((a,b)=>b.left-a.left).flatMap(({x,left},n)=>
  Array.from({length:Math.ceil(left/60)},(_,i)=>({key:'subject:'+x.id+'#'+(i+1),kind:'subject',ref:{},subjectId:x.id,minutes:Math.max(25,Math.min(60,Math.round((left-i*60)/5)*5)),tier:5,order:[2,n,i],reason:x.code+' is '+dur(left)+' under target'})).filter((_,i)=>left-i*60>=25))
 const second=P.propose({items:subjects,from,to,replace:first.placed})
 st.plan={from,to,week:days[0],placed:sorted([...first.placed,...second.placed]),unplaced:[...first.unplaced,...second.unplaced]}
 draw()
 const el=host.querySelector('#f02-plan');if(el instanceof HTMLElement){if(innerWidth<1100)el.scrollIntoView({block:'start',behavior:studyReduced()?'auto':'smooth'});/** @type {any} */(el.querySelector('[data-do=acceptAll]')||el.querySelector('h3'))?.focus({preventScroll:true})}
}
const sorted=list=>list.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.start-b.start)
const itemName=i=>(i.title||S.subjects.get(i.subjectId)?.code||'Study')+(i.part&&typeof i.part==='number'?' · part '+i.part:'')
function acceptPlan(list){
 const r=P.accept(list);if(!st.plan)return r
 // A plan that was not saved stays as it was. The notice already says so.
 if(!r.ok&&(r.taken||[]).length<list.length){queue();return r}
 const taken=new Set((r.taken||[]).map(p=>p.id))
 st.plan.placed=st.plan.placed.filter(p=>!list.some(x=>x.id===p.id)||taken.has(p.id)).map(p=>taken.has(p.id)?{...p,problem:'This time is taken now'}:p)
 if(!st.plan.placed.length&&!st.plan.unplaced.length)st.plan=null
 if(!r.ok&&r.problem)showToast(r.problem,'info')
 draw();return r
}
function dropPlan(p){
 if(S.undo.run(itemName(p.item)+' left out '+inWeekText(),()=>S.links.dismiss(p.item.key,{until:st.plan.to})).problem)return
 st.plan.placed=st.plan.placed.filter(x=>x!==p);draw()
}
function movePlan(p,date,text){
 const t=parseTime(text);if(!t||t.end==null)return timeProblem(text)||TIME
 const end=ends(t)
 if(st.plan.placed.some(x=>x!==p&&x.date===date&&x.start<end&&t.start<x.end))return'Another suggestion has this time'
 if(!P.gaps(date,{min:5}).some(g=>g.start<=t.start&&g.end>=end))return'This time is not free'
 Object.assign(p,{date,start:t.start,end,problem:'',editing:false});sorted(st.plan.placed);return''
}
function splitItem(u){
 const parts=P.split(u.item,u.split),r=P.propose({items:parts,from:st.plan.from,to:st.plan.to,replace:st.plan.placed})
 st.plan.placed=sorted([...st.plan.placed,...r.placed]);st.plan.unplaced=[...st.plan.unplaced.filter(x=>x!==u),...r.unplaced];draw()
}
const useReplacement=(date,b)=>{
 const p=P.replacement(date,b.id);if(!p)return
 if(b.title)p.item.title=b.title
 S.undo.run(name(b)+' replaced on '+short(p.date)+' at '+P.clock(p.start),()=>{if(b.state!=='skipped')P.change(date,b.id,{skip:'skip'});P.accept([p],{extra:()=>S.links.dismiss('replace:'+date+':'+b.id)})})
}

// ---------- Older changes, repeated changes and subject matches ----------

const oldChanges=()=>{
 const ok=dated().confirmed||{},out=[]
 for(let w=0;w<7;w++)P.weekly(w).forEach((slot,i)=>{
  const k=key(w)+'-'+i;if(ok[slot.id])return
  if(skippedSlots[k])out.push({k,w,slot,field:'skip',value:'skip',text:'skipped'})
  if(adjustments[k])out.push({k,w,slot,field:'shift',value:adjustments[k],text:'moved '+(adjustments[k]>0?'+':'−')+Math.abs(adjustments[k])+' min'})
  if(bufferChoices[k])out.push({k,w,slot,field:'buffer',value:bufferChoices[k],text:'used for '+({hobby:'free time'}[bufferChoices[k]]||bufferChoices[k])})
 })
 return out
}
function settleOld(choice){
 const list=oldChanges(),days=weekDays(today())
 S.undo.run(choice==='week'?'Older changes kept for this week':choice==='every'?'Older changes kept every week':'Older changes cleared',()=>{
  const times=Object.fromEntries(list.map(c=>[c.k+c.field,P.block(days.find(d=>weekday(d)===c.w),c.slot.id)]))
  editMeta(all=>{
   all.legacy??={adjustments:{...adjustments},skippedSlots:{...skippedSlots},bufferChoices:{...bufferChoices}}
   if(choice==='every')all.confirmed={...all.confirmed,...Object.fromEntries(list.map(c=>[c.slot.id,true]))}
  })
  if(choice==='every')return
  for(const c of list){delete skippedSlots[c.k];delete adjustments[c.k];delete bufferChoices[c.k]}
  saveScheduleState()
  if(choice==='week')for(const c of list){
   const date=days.find(d=>weekday(d)===c.w),was=times[c.k+c.field]
   if(!was||dated().days?.[date]?.[c.field+'s']?.[c.slot.id])continue
   P.change(date,c.slot.id,{[c.field]:c.field==='shift'?plain(was):c.value})
  }
 })
}
// The same change on three matching weeks can become the weekly rule.
const habits=date=>P.on(date).blocks.filter(b=>b.origin==='weekly').flatMap(b=>{
 const last=date<=today()?date:P.addDays(date,-7*Math.ceil(ui.daysTo(date)/7)),days=[0,7,14].map(n=>P.addDays(last,-n)),all=dated().days||{}
 const skips=days.every(d=>all[d]?.skips?.[b.id]?.reason==='skip'),times=days.map(d=>all[d]?.shifts?.[b.id]?.time),same=times[0]&&times.every(t=>t===times[0])
 const k='pattern:'+b.id+':'+(skips?'skip':times[0])
 return(skips||same)&&!S.links.dismissed(k)?[{b,date:last,k,what:skips?'skip':'shift',text:name(b)+(skips?' was skipped':' moved to '+times[0].split('-')[0])+' on three '+DAY[weekday(date)]+'s in a row'}]:[]
})
const matches=()=>[0,1,2,3,4,5,6].flatMap(w=>P.weekly(w).flatMap(slot=>{
 if(slot.subjectId||!['class','study','revision'].includes(slot.kind||slot.type))return[]
 const r=S.subjects.resolve(slot.activity);return r.id&&r.match!=='exact'?[{w,slot,subject:r.subject}]:[]
}))
function reviewMatches(){
 const list=matches()
 ui.sheet({title:'Match blocks to subjects',content:'<p>Tick the blocks that belong to the subject shown.</p>'+list.map((m,i)=>'<label class="f02-match"><input type="checkbox" value="'+i+'"><span><strong>'+esc(m.slot.activity)+'</strong><small>'+DAY[m.w]+' '+esc(m.slot.time)+'</small></span><span>'+esc(m.subject.code)+'</span></label>').join(''),
  actions:[{label:'Cancel'},{label:'Match ticked',primary:true,run:s=>{
   const on=[...s.body.querySelectorAll('input:checked')].map(x=>list[x.value])
   if(on.length&&S.undo.run(ui.plural(on.length,'block')+' matched',()=>{for(const m of on)P.saveBlock({weekday:m.w},{...m.slot,subjectId:m.subject.id})}).problem)return
   s.close()
  }}]})
}

// ---------- Copy, clear and settings ----------

/** The weekly blocks of a weekday as they run, with the older weekly changes applied. */
const entries=w=>P.weekly(w).map((slot,i)=>{
 const k=key(w)+'-'+i,t=storedTime(slot.time)||{start:null,end:null},by=t.start==null?0:adjustments[k]||0,kind=slot.kind||KINDS[slot.type]&&slot.type||'other'
 return{w,k,tag:w+':'+slot.id,slot,kind,by,start:t.start==null?null:t.start+by,end:t.end==null?null:ends(t)+by,skip:!!skippedSlots[k],buffer:kind==='buffer'?bufferChoices[k]||'':'',pref:prefOf(slot.id)}
})
const subjectKey=x=>x.subjectId||S.subjects.byCode(x.activity)?.id||String(x.activity||'').trim().toLowerCase()
const looks=e=>JSON.stringify([e.start,e.end,e.skip,e.buffer,e.kind,e.slot.classType||'',subjectKey(e.slot),e.slot.title||'',e.slot.room||''])
const sameSlot=(a,b)=>a.slot.time===b.slot.time&&subjectKey(a.slot)===subjectKey(b.slot)
const samePref=(a,b)=>!a.pref||JSON.stringify([a.pref.tracked!==false,a.pref.units,a.pref.courseId])===JSON.stringify([b.pref?.tracked!==false,b.pref?.units,b.pref?.courseId])
/** What a copy does to each target day. Nothing is written here. */
function copyPlan(from,days,mode){
 const source=entries(from),plan=days.map(w=>{
  const left=entries(w),p={w,add:[],same:[],update:[],keep:[],drop:[]}
  const take=test=>{const i=left.findIndex(test);return i<0?null:left.splice(i,1)[0]}
  const rest=source.filter(a=>{const x=take(x=>looks(x)===looks(a)&&(mode!=='replace'||samePref(a,x)));if(x)p.same.push(x);return!x})
  // A block with the same time and subject keeps its marks, links and changes, and takes the other details.
  for(const a of rest){const x=mode==='replace'&&take(x=>sameSlot(a,x));if(x)p.update.push({...a,to:x,tag:'u'+x.tag});else p.add.push({...a,tag:'n'+w+':'+a.slot.id})}
  if(mode==='replace')p.drop=left.map(x=>({...x,tail:tail(x.slot.id)}));else p.keep=left
  return p
 })
 const solid=x=>!x.skip&&x.end!=null&&x.start!=null,meet=(a,b,by)=>a.start<b.end+by&&b.start+by<a.end
 const after=w=>{const p=plan.find(p=>p.w===w);return(p?[...p.same,...p.keep,...p.update,...p.add]:entries(w)).filter(solid)}
 // One-off blocks, exams and make-ups on the coming dates of these days.
 const once=[...new Set([...Object.entries(dated().days||{}).filter(([,x])=>x.blocks?.length).map(([d])=>d),...exams.map(x=>x.date),...Object.keys(attendanceState.makeups||{})])].filter(d=>d>=today()).sort().flatMap(date=>P.on(date).blocks.filter(b=>b.origin!=='weekly'&&P.busy(b)))
 const pairs=new Set(),clashes=[]
 for(const p of plan)for(const a of [...p.add,...p.update].filter(solid)){
  // Blocks that overlap on the copied day itself do so already, so they are not counted again.
  const next=(p.w+1)%7,prev=(p.w+6)%7,near=[...p.keep.filter(x=>solid(x)&&meet(a,x,0)).map(x=>[x,p.w]),...after(prev).filter(x=>meet(a,x,-1440)).map(x=>[x,prev]),...after(next).filter(x=>meet(a,x,1440)).map(x=>[x,next])]
  const ones=once.filter(b=>{const n=(weekday(b.date)-p.w+7)%7;return n===0&&meet(a,b,0)||n===6&&meet(a,b,-1440)||n===1&&meet(a,b,1440)})
  const meets=[...near.map(([x,w])=>[x.tag,label(x.slot)+' '+span(x)+(w===p.w?'':' on '+DAY[w])]),...ones.map(b=>[b.date+b.id,name(b)+' on '+short(b.date)])]
  for(const[tag,text]of meets){const k=[a.tag,tag].sort().join('|');if(!pairs.has(k)){pairs.add(k);clashes.push(label(a.slot)+' '+P.clock(a.start)+(plan.length>1?' on '+DAY[p.w]:'')+' with '+text)}}
  a.over=meets.map(([,text])=>text)
 }
 const count=k=>plan.reduce((n,p)=>n+p[k].length,0)
 return{from,days:plan,clashes,add:count('add'),same:count('same'),update:count('update'),keep:count('keep'),drop:count('drop')}
}
const entryName=x=>label(x.slot)+(x.start==null?'':' '+P.clock(x.start))
/** Copies weekly blocks with their weekly changes and class settings. Changes made for one date stay with that date. */
function copyDay(from,days,mode){
 const plan=copyPlan(from,days,mode),first=weekDays(today())[0],drop=plan.days.flatMap(p=>p.drop)
 if(!plan.add&&!plan.update&&!plan.drop){showToast('Every '+DAY[from]+' block is already there','info');return{ok:false}}
 const text=DAY[from]+' copied to '+listed(days.map(w=>DAY[w].slice(0,3)))+'. '+[plan.add&&ui.plural(plan.add,'block')+' added',plan.update&&ui.plural(plan.update,'block')+' updated',plan.same&&plan.same+' already there',drop.length&&(drop.length<3?listed(drop.map(entryName)):entryName(drop[0])+' and '+(drop.length-1)+' more')+' replaced'].filter(Boolean).join(', ')
 return S.undo.run(text,()=>{
  const made=[],prefs={...attendanceState.blockPrefs},raw=x=>{const{id:_,slotNo,since,...b}=structuredClone(x.slot);return b}
  // Class numbers are read before the order changes, so attendance marks keep their class.
  const numbers=new Map(plan.days.flatMap(p=>p.update.map(x=>[x.to.slot.id,x.to.slot.slotNo??weekDays(today()).map(d=>P.block(d,x.to.slot.id)).find(Boolean)?.slotNo])))
  for(const p of plan.days){
   for(const x of p.drop)P.removeBlock({weekday:p.w,id:x.slot.id})
   const taken=new Set(P.weekly(p.w).map(b=>b.seriesId).filter(Boolean))
   for(const x of p.update){P.saveBlock({weekday:p.w},{...raw(x),id:x.to.slot.id,slotNo:numbers.get(x.to.slot.id),seriesId:x.to.slot.seriesId,...(x.to.slot.since&&{since:x.to.slot.since})});made.push({w:p.w,id:x.to.slot.id,x})}
   for(const x of p.add){
    const b=raw(x);if(taken.has(b.seriesId))delete b.seriesId
    made.push({w:p.w,id:P.saveBlock({weekday:p.w},{...b,since:first}).block.id,x})
   }
  }
  forget(drop.map(x=>x.slot.id))
  for(const{w,id,x}of made){
   const k=key(w)+'-'+P.weekly(w).findIndex(b=>b.id===id),put=(map,v)=>{if(v)map[k]=v;else delete map[k]}
   put(skippedSlots,skippedSlots[x.k]);put(adjustments,adjustments[x.k]);put(bufferChoices,bufferChoices[x.k])
   if(x.pref)prefs[id]=structuredClone(x.pref)
  }
  saveScheduleState()
  const weekly=made.filter(m=>m.x.skip||m.x.by||m.x.buffer);if(weekly.length)editMeta(all=>{all.confirmed={...all.confirmed,...Object.fromEntries(weekly.map(m=>[m.id,true]))}})
  if(made.some(m=>m.x.pref)){attendanceState={...attendanceState,blockPrefs:{...Object.fromEntries(Object.entries(prefs).filter(([k])=>!drop.some(x=>x.slot.id===k)))}};saveAttendanceState()}
  queue()
 })
}
/** The preview: each target day with what is added, kept and replaced. */
function copyHtml(plan){
 const about=x=>[x.kind==='class'&&CLASS[x.slot.classType],x.by&&(x.by>0?'+':'−')+Math.abs(x.by)+' min every week',x.skip&&'skipped every week',x.buffer&&bufferName(x),x.pref&&(x.pref.tracked===false?'ignored in Attendance':x.pref.units?'counts as '+ui.plural(x.pref.units,'class','classes'):'')]
 const line=(word,tone,x,more=[])=>'<li>'+K.badge(word,tone)+'<span><b>'+span(x)+'</b> '+esc(label(x.slot))+'<small>'+esc([...about(x),...more].filter(Boolean).join(', '))+'</small></span></li>'
 const busy=plan.days.length<3
 return plan.days.map(p=>{
  const facts=[p.add.length&&p.add.length+' added',p.update.length&&p.update.length+' updated',p.same.length&&p.same.length+' already there',p.keep.length&&p.keep.length+' kept',p.drop.length&&p.drop.length+' replaced'].filter(Boolean).join(', ')
  const rows=[...p.drop.map(x=>({x,html:line('Replaced','warn',x,[tailText(x.tail).length?'also clears '+listed(tailText(x.tail)):''])})),...p.update.map(x=>({x,html:line('Updated','good',x,['keeps its marks, links and changes',x.over?.length?'overlaps '+listed(x.over):''])})),...p.add.map(x=>({x,html:line('Added','good',x,[x.over?.length?'overlaps '+listed(x.over):''])})),...p.same.map(x=>({x,html:line('Same','',x)})),...p.keep.map(x=>({x,html:line('Kept','',x)}))]
  return'<details'+(busy||p.drop.length||p.add.some(x=>x.over?.length)?' open':'')+'><summary><strong>'+DAY[p.w]+'</strong> '+esc(facts||'nothing to copy')+'</summary><ul>'+rows.sort((a,b)=>(a.x.start??-1)-(b.x.start??-1)).map(r=>r.html).join('')+'</ul></details>'
 }).join('')
}
function openCopy(from=weekday(st.date)){
 if(!P.weekly(from).length){
  const full=[1,2,3,4,5,6,0].filter(w=>P.weekly(w).length)
  if(!full.length)return showToast('Add a weekly block first','info')
  return pickCopy(full[0],[from])
 }
 pickCopy(from,[])
}
function pickCopy(from,ticked){
 const order=[1,2,3,4,5,6,0]
 const read=body=>({from:+body.querySelector('#f02-from').value,days:[...body.querySelectorAll('[name=day]:checked')].map(x=>+x.value),mode:body.querySelector('[name=mode]:checked').value})
 ui.sheet({title:'Copy a day',kind:'ask',content:body=>{
  body.innerHTML='<div class="st-field"><label for="f02-from">Copy the weekly blocks of</label><select id="f02-from">'+order.map(w=>'<option value="'+w+'"'+(w===from?' selected':'')+(P.weekly(w).length?'':' disabled')+'>'+DAY[w]+' · '+ui.plural(P.weekly(w).length,'block')+'</option>').join('')+'</select></div><fieldset class="f02-days"><legend>To</legend>'+order.map(w=>'<label><input type="checkbox" name="day" value="'+w+'"'+(ticked.includes(w)?' checked':'')+'><span>'+DAY[w].slice(0,3)+'</span></label>').join('')+'</fieldset><button type="button" class="st-btn" data-preset>Tue to Fri</button><fieldset class="f02-mode"><legend>Blocks already there</legend><label><input type="radio" name="mode" value="merge" checked> Keep them and add these</label><label><input type="radio" name="mode" value="replace"> Replace them</label></fieldset><p role="status" class="f02-count"></p><div class="f02-copy" data-copy></div><p class="fx-note">Weekly changes go with the copy: moves, skips, buffer choices and class settings. Changes made for one date stay with that date. Copies start in the week of '+esc(short(weekDays(today())[0]))+'.<span data-gone> Replaced blocks leave every week, past ones too. Their outcomes and attendance marks stay.</span></p>'
  const sync=()=>{
   const v=read(body)
   for(const x of body.querySelectorAll('[name=day]')){x.disabled=+x.value===v.from;if(x.disabled)x.checked=false}
   const plan=copyPlan(v.from,v.days,v.mode),hits=plan.clashes
   body.querySelector('.f02-mode').hidden=!v.days.some(w=>P.weekly(w).length)
   body.querySelector('.f02-count').textContent=!v.days.length?'Choose at least one day.':DAY[v.from]+' to '+listed(v.days.map(w=>DAY[w]))+': '+[plan.add&&ui.plural(plan.add,'block')+' will be added.',plan.update&&ui.plural(plan.update,'block')+' will be updated.',plan.drop&&ui.plural(plan.drop,'block')+' will be replaced.',plan.same&&plan.same+' already there, not copied again.',hits.length?ui.plural(hits.length,'clash','clashes')+' with blocks that stay: '+listed(hits.length>3?[...hits.slice(0,2),(hits.length-2)+' more']:hits)+'.':'No clashes.'].filter(Boolean).join(' ')
   body.querySelector('[data-gone]').hidden=!plan.drop
   body.querySelector('[data-copy]').innerHTML=copyHtml(plan)
  }
  body.onchange=sync;body.querySelector('[data-preset]').onclick=()=>{for(const x of body.querySelectorAll('[name=day]'))x.checked=['2','3','4','5'].includes(x.value);sync()};sync()
 },actions:[{label:'Cancel'},{label:'Copy',primary:true,run:s=>{const v=read(s.body);if(!v.days.length){s.body.querySelector('[name=day]:enabled')?.focus();return}if(!copyDay(v.from,v.days,v.mode).problem)s.close()}}]})
}
function clearChanges(extra){
 return S.undo.run('Changes cleared for the week of '+short(weekDays(st.date)[0]),()=>editMeta(all=>{
  for(const d of weekDays(st.date)){const x=all.days[d];if(!x)continue;delete x.skips;delete x.shifts;delete x.buffers;if(extra)delete x.blocks;if(!Object.keys(x).length)delete all.days[d]}
 }))
}
async function askClear(){
 const days=weekDays(st.date),all=dated().days||{},n=days.reduce((n,d)=>n+['skips','shifts','buffers'].reduce((m,f)=>m+Object.keys(all[d]?.[f]||{}).length,0),0),extra=days.reduce((n,d)=>n+(all[d]?.blocks?.length||0),0)
 if(!n&&!extra)return showToast('No changes to clear '+inWeekText(),'info')
 const v=await ui.form({title:'Clear changes '+inWeekText(),body:ui.plural(n,'skip, move or buffer choice','skips, moves and buffer choices')+' will go back to the weekly pattern. Study time, outcomes and other weeks stay.',action:'Clear changes',danger:true,fields:extra?[{name:'extra',label:'Also remove '+ui.plural(extra,'one-off block'),type:'checkbox',value:false}]:[]})
 if(v)clearChanges(v.extra)
}
function openPlanning(){
 const set=(k,v)=>S.settings.set('planning.'+k,v,'Planning hours changed')
 const sheet=ui.sheet({title:'Planning hours',content:body=>paint(body)})
 function paint(body){
  const o=P.settings(),field=(k,label,type,hint,more='')=>'<div class="st-field"><label for="f02-s-'+k+'">'+label+'</label><input id="f02-s-'+k+'" data-k="'+k+'" type="'+type+'" value="'+esc(o[k]??'')+'" '+more+'>'+(hint?'<small>'+hint+'</small>':'')+'<small class="st-error" role="alert"></small></div>'
  const hint=k=>settings.planning?.[k]===undefined?'App starting value':''
  body.innerHTML='<p>The app suggests study only inside these hours.</p><div class="f02-two">'+field('start','From','time',hint('start'))+field('end','Until','time',hint('end'))+field('capMin','Most study in a day, in minutes','number','Empty uses that day’s goal','min="0" max="960" step="15"')+field('minGapMin','Smallest gap to use, in minutes','number',hint('minGapMin'),'min="10" max="240" step="5"')+field('taskMin','Task length without an estimate, in minutes','number',hint('taskMin'),'min="10" max="480" step="5"')+'</div><h3>Protected times</h3><p>Nothing is suggested in these times.</p>'+
   o.protected.map(x=>'<div class="fx-row"><span class="grow"><span class="title">'+esc(x.label||'Protected')+'</span><span class="fx-meta">'+(x.days?.length&&x.days.length<7?x.days.map(d=>DAY[d].slice(0,3)).join(', '):'Every day')+' · '+esc(x.start)+'–'+esc(x.end)+'</span></span>'+K.button('Edit',{small:true,attrs:{'data-edit-time':x.id}})+K.button('Remove',{small:true,kind:'quiet',attrs:{'data-drop-time':x.id}})+'</div>').join('')+K.button('Add protected time',{attrs:{'data-new-time':true}})
  body.onchange=e=>{
   const el=e.target,k=el.dataset?.k;if(!k)return
   const num=el.type==='number',v=num?el.value===''?null:+el.value:el.value,other=k==='start'?P.settings().end:P.settings().start
   const problem=num?v===null?k==='capMin'?'':'Enter a number':v<+el.min||v>+el.max?'Use '+el.min+' to '+el.max:'':!v?'Enter a time':(k==='start'?v>=other:v<=other)?'The window has to end after it starts':''
   el.closest('.st-field').querySelector('.st-error').textContent=problem;if(!problem)set(k,v)
  }
  body.onclick=async e=>{
   const b=e.target.closest('button');if(!b)return
   const list=P.settings().protected
   if(b.dataset.dropTime){set('protected',list.filter(x=>x.id!==b.dataset.dropTime));return paint(body)}
   if(!b.dataset.editTime&&!('newTime'in b.dataset))return
   const x=list.find(x=>x.id===b.dataset.editTime)||{id:S.uid('pt-'),label:'',start:'13:00',end:'14:00'}
   const v=await ui.form({title:x.label||'Protected time',fields:[{name:'label',label:'Name',value:x.label,required:true,placeholder:'Lunch'},{name:'start',label:'From',type:'time',value:x.start,required:true},{name:'end',label:'Until',type:'time',value:x.end,required:true,validate:(v,all)=>v===all.start?'Choose a later time':''},
    ...[1,2,3,4,5,6,0].map(w=>({name:'d'+w,label:DAY[w],type:'checkbox',value:!x.days||x.days.includes(w)}))],validate:v=>[0,1,2,3,4,5,6].some(w=>v['d'+w])?'':'Choose at least one day'})
   if(!v)return
   const next={id:x.id,label:v.label,start:v.start,end:v.end,days:[0,1,2,3,4,5,6].filter(w=>v['d'+w])}
   set('protected',list.some(y=>y.id===x.id)?list.map(y=>y.id===x.id?next:y):[...list,next]);paint(body)
  }
 }
 return sheet
}
function useDay(){
 const own=weekday(st.date),follow=P.term.current()?.overrides.find(o=>o.date===st.date&&o.follows!=null)
 return[...[1,2,3,4,5,6,0].filter(w=>w!==own&&P.weekly(w).some(b=>(b.kind||b.type)==='class')).map(w=>({label:DAY[w]+'’s classes',detail:follow?.follows===w?'In use':'',run:()=>P.term.setOverride(st.date,{follows:w})})),follow&&{label:'Back to '+DAY[own],run:()=>P.term.setOverride(st.date,{follows:null})}]
}

// ---------- Calendar file ----------

const utc=d=>d.toISOString().replace(/[-:]|\.\d{3}/g,'')
// One offset fits the file only when every event starts and ends in it. A clock change between two events of one night counts.
const zone=times=>{
 const offsets=new Set(times.map(([date,min])=>{const d=S.parseDay(date);return new Date(d.getFullYear(),d.getMonth(),d.getDate(),0,min).getTimezoneOffset()})),id=Intl.DateTimeFormat().resolvedOptions().timeZone
 if(offsets.size!==1||!id)return null
 const[offset]=offsets,m=Math.abs(offset),text=(offset>0?'-':'+')+String(Math.floor(m/60)).padStart(2,'0')+String(m%60).padStart(2,'0')
 return{id,text}
}
const fold=line=>{
 const out=[];let part='',size=0
 for(const c of line){const n=new TextEncoder().encode(c).length;if(size+n>(out.length?74:75)){out.push(part);part='';size=0}part+=c;size+=n}
 return[...out,part].join('\r\n ')
}
const escapeText=v=>String(v).replace(/[\\,;]/g,'\\$&').replace(/\r\n?|\n/g,'\\n').replace(/[\x00-\x08\x0b-\x1f\x7f]/g,'')
const dates=(from,to)=>{const out=[];for(let d=from;d<=to;d=P.addDays(d,1))out.push(d);return out}
const onceDates=from=>[...Object.entries(dated().days||{}).filter(([,x])=>Object.keys(x).length).map(([d])=>d),...exams.map(x=>x.date),...Object.keys(attendanceState.makeups||{})].filter(d=>d&&d>=from).sort()
/** The calendar file and what it holds. Without `to` the weekly blocks never end. `only` writes single events.
 * One-off blocks and exams after `to` stay in the file, because the date ends the weekly blocks alone.
 * @param {{from: string, to?: string|null, only?: boolean}} range */
function calendarFile({from,to,only}){
 const limit=to||P.addDays(from,366),bound=to||'9999',term=P.term.current(),day=date=>date.replace(/-/g,''),at=(date,min)=>day(P.addDays(date,Math.floor(min/1440)))+'T'+P.clock(min).replace(':','')+'00'
 // Older blocks can hold a time in another form, such as 9:00 AM. One that cannot be read becomes a whole day.
 const timed=b=>{const t=b.start==null&&storedTime(b.time);return t?{...b,start:t.start,end:ends(t)}:b}
 const all=[...dates(from,limit),...(only?[]:[...new Set(onceDates(from))].filter(d=>d>limit))].map(date=>({date,blocks:P.on(date).blocks.map(timed)}))
 const tz=zone(all.flatMap(({date,blocks})=>blocks.filter(b=>b.start!=null&&(date<=limit||b.origin!=='weekly')).flatMap(b=>[[date,b.start],[date,b.end??b.start]])))
 const stamp=(prop,date,min)=>prop+(min==null?';VALUE=DATE:'+day(date):(tz?';TZID='+tz.id:'')+':'+at(date,min)),made=utc(new Date())
 const out=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Study Schedule Pro//Schedule//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH'],info={series:0,events:0,once:0,exams:0,untimed:[],zone:tz?.id||'',first:'',last:''}
 if(tz)out.push('BEGIN:VTIMEZONE','TZID:'+tz.id,'BEGIN:STANDARD','DTSTART:19700101T000000','TZOFFSETFROM:'+tz.text,'TZOFFSETTO:'+tz.text,'END:STANDARD','END:VTIMEZONE')
 const title=b=>{const code=S.subjects.get(b.subjectId)?.code,text=unnamed(b)?bufferName(b):name(b);return(code&&b.title&&b.title!==code?code+' '+text:text)+(b.kind==='buffer'&&!unnamed(b)&&USE[b.buffer]?' ('+USE[b.buffer].toLowerCase()+')':'')}
 const event=(uid,date,b,extra=[])=>{
  out.push('BEGIN:VEVENT','UID:'+uid+'@study-schedule-pro','DTSTAMP:'+made,...extra,stamp('DTSTART',date,b.start))
  if(b.start==null)out.push('DTEND;VALUE=DATE:'+day(P.addDays(date,1)))
  else if(b.end!=null)out.push(stamp('DTEND',date,b.end))
  out.push('SUMMARY:'+escapeText(title(b)),'CATEGORIES:'+escapeText(typeName(b)))
  if(b.room)out.push('LOCATION:'+escapeText(b.room))
  out.push('END:VEVENT')
  if(b.start==null&&b.time&&!info.untimed.some(x=>x.id===b.id))info.untimed.push({id:b.id,text:name(b)+' “'+b.time+'”'})
 }
 const seen=date=>{if(!info.first||date<info.first)info.first=date;if(date>info.last)info.last=date;info.events++}
 const runs=b=>b&&b.state!=='skipped'&&!b.cancelled&&!b.suspended
 const own=(date,b)=>!!(dated().days?.[date]?.shifts?.[b.id]||dated().days?.[date]?.buffers?.[b.id]!==undefined)
 for(let w=0;w<7&&!only;w++)for(const[index,slot]of P.weekly(w).entries()){
  // Classes stop with the term even when the other weekly blocks have no end.
  const stop=!to&&term&&(slot.kind||slot.type)==='class'?term.end:to,rows=all.filter(d=>weekday(d.date)===w&&d.date<=(stop||bound)).map(d=>({date:d.date,b:d.blocks.find(b=>b.id===slot.id)})),first=rows.findIndex(x=>runs(x.b));if(first<0)continue
  const list=rows.slice(first),base=list.find(x=>x.b&&!own(x.date,x.b))?.b||timed({...list[0].b,time:slot.time,start:null,end:null,buffer:bufferChoices[key(w)+'-'+index]||null}),end=stop&&S.parseDay(P.addDays(stop,1)).getTime()-1000
  const until=!stop?'':';UNTIL='+(base.start==null?day(stop):tz?utc(new Date(end)):day(stop)+'T235959')
  event(slot.id,list[0].date,base,['RRULE:FREQ=WEEKLY'+until,...list.filter(x=>!runs(x.b)).map(x=>stamp('EXDATE',x.date,base.start))])
  info.series++
  for(const x of list)if(runs(x.b)){seen(x.date);if(x.b.start!==base.start||x.b.end!==base.end||typeName(x.b)!==typeName(base))event(slot.id,x.date,x.b,[stamp('RECURRENCE-ID',x.date,base.start)])}
 }
 // One-off events, and classes that follow another weekday, stand alone. A make-up number can repeat, so its date is part of the UID.
 for(const{date,blocks}of all)for(const b of blocks){
  const weekly=b.origin==='weekly';if(!runs(b)||!only&&weekly&&(date>bound||P.weekly(weekday(date)).some(x=>x.id===b.id)))continue
  event(b.id+(weekly||b.origin==='makeup'?'-'+date:''),date,b);seen(date)
  if(b.origin==='exam')info.exams++;else info.once++
 }
 out.push('END:VCALENDAR')
 return{text:out.map(fold).join('\r\n')+'\r\n',info}
}
const calendar=range=>calendarFile(range).text
function exportCalendar(){
 const term=P.term.current(),date=st.date,end=term&&term.end>=today()?term.end:'',week=weekDays(date),full=d=>ui.date(d,{weekday:'short',day:'numeric',month:'short',year:'numeric'})
 const start=term&&term.end>=today()?term.start:weekDays(today())[0]
 const scopes={term:{label:end?'Every week until the term ends':'Every week',file:'every-week-from-'+start},week:{label:'Week of '+short(week[0]),file:'week-'+week[0]},day:{label:ui.date(date,{weekday:'long',day:'numeric',month:'long'}),file:'day-'+date}}
 let made=/** @type {any} */(null)
 const field=(body,k)=>/** @type {any} */(body.querySelector('#f02-x-'+k))
 const range=body=>{const what=field(body,'what').value,last=field(body,'end').value;return what==='day'?{what,from:date,to:date,only:true}:what==='week'?{what,from:week[0],to:week[6],only:true}:{what,from:start,to:last||null,only:false}}
 const paint=body=>{
  const v=range(body),weekly=v.what==='term',problem=weekly&&v.to&&v.to<[today(),start].sort().at(-1)?'Choose a later date':''
  body.querySelector('[data-end]').hidden=!weekly
  body.querySelector('.st-error').textContent=problem;field(body,'end').setAttribute('aria-invalid',String(!!problem))
  made=null
  const box=body.querySelector('[data-about]');if(problem){box.innerHTML='';return}
  let html=''
  try{
   const{text,info}=calendarFile(v);made={...v,text,info}
   const kinds=[info.series&&ui.plural(info.series,'weekly block'),info.once&&ui.plural(info.once,weekly?'one-off block':'block'),info.exams&&ui.plural(info.exams,'exam')].filter(Boolean),after=weekly&&v.to&&info.last>v.to
   html='<dl><div><dt>Dates</dt><dd>'+esc(v.what==='day'?full(date):weekly&&!v.to?'From '+full(start)+', with no end':full(v.from)+' to '+full(after?info.last:v.to))+'</dd></div><div><dt>Events</dt><dd>'+esc(!info.events?'None on these dates':weekly?(v.to?ui.plural(info.events,'event')+' from ':'')+listed(kinds):listed(kinds))+'</dd></div><div><dt>Time zone</dt><dd>'+esc(info.zone||'None saved')+'</dd></div></dl>'+
    (after?'<p class="fx-note">Weekly blocks end on '+esc(full(v.to))+'. One-off blocks and exams after that date are included.</p>':'')+
    (info.zone?'':'<p class="fx-note">The clocks change in these dates, so times are saved without a time zone. An event at 09:00 shows at 09:00 in whatever zone the calendar uses.</p>')+
    (info.untimed.length?'<p class="fx-note fx-warn">Saved as whole days, because the time could not be read: '+esc(listed(info.untimed.map(x=>x.text)))+'.</p>':'')
  }catch(error){console.warn('[Study] the calendar file failed',error);html='<p class="fx-note fx-warn">The calendar file could not be made for these dates.</p>'}
  box.innerHTML=html
 }
 ui.sheet({title:'Export calendar',kind:'ask',content:body=>{
  body.innerHTML='<p>The file opens in Google Calendar, Apple Calendar and Outlook. Exams and moved classes are included.</p><div class="st-field"><label for="f02-x-what">Dates</label><select id="f02-x-what">'+Object.entries(scopes).map(([k,x])=>'<option value="'+k+'">'+esc(x.label)+'</option>').join('')+'</select></div><div class="st-field" data-end><label for="f02-x-end">Last date for weekly blocks</label><input id="f02-x-end" type="date" value="'+end+'" aria-describedby="f02-x-error">'+(end?'':'<small>Leave empty for no end</small>')+'<small class="st-error" role="alert" id="f02-x-error"></small></div><div class="f02-about" role="status" data-about></div>'
  body.oninput=()=>paint(body);paint(body)
  body.onkeydown=e=>{if(e.key==='Enter'&&e.target.matches('input')){e.preventDefault();/** @type {any} */(body.parentElement.querySelector('footer .primary')).click()}}
 },actions:[{label:'Cancel'},{label:'Export',primary:true,run:s=>{
  paint(s.body)
  const error=s.body.querySelector('.st-error').textContent;if(error){field(s.body,'end').focus();return}
  if(!made)return showToast('The calendar file could not be made. Nothing was downloaded.','error')
  if(!made.info.events)return showToast('Add a block to these dates first','warning')
  const file='study-schedule-'+scopes[made.what].file+'.ics',x=made
  s.close()
  try{
   const url=URL.createObjectURL(new Blob([x.text],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a')
   a.href=url;a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)
   showToast('Download started: '+file+'. Check your browser’s downloads. '+scopes[x.what].label+(x.what==='term'&&!x.to?'':', '+ui.plural(x.info.events,'event'))+'.','success')
  }catch(error){console.warn('[Study] the calendar download failed',error);showToast('The calendar file could not be saved. Nothing was downloaded.','error')}
 }}]})
}

// ---------- Page ----------

const snooze=(label,key,options)=>{S.undo.run(label,()=>S.links.dismiss(key,options));queue()}
const color=b=>S.subjects.get(b.subjectId)?.color||''
const tone=b=>color(b)?' style="--tone:'+esc(color(b))+'"':''
const attr=o=>Object.entries(o).map(([k,v])=>' '+k+'="'+esc(v)+'"').join('')
const dim=b=>st.filter&&b.subjectId!==st.filter?' dim':''
// Blocks that share time with this one, on its date or across midnight. A kept clash turns quiet.
const clashKey=(a,b)=>'clash:'+(a.date===b.date?a.date+':'+[a.id,b.id].sort().join('+'):[id(a.date,a),id(b.date,b)].sort().join('+'))
const shares=(date,b)=>[...b.clashes.map(x=>P.block(date,x)),...P.nearClashes(date,b.id)].filter(Boolean)
const loud=(date,b)=>shares(date,b).filter(x=>!S.links.dismissed(clashKey(b,x)))
const quiet=(date,b)=>shares(date,b).filter(x=>S.links.dismissed(clashKey(b,x)))
const others=(date,list)=>called(list[0])+(list[0].date===date?'':' on '+ui.date(list[0].date,{weekday:'short'}))+(list.length>1?' and '+(list.length-1)+' more':'')
// Totals add every block, and the shared time is named beside them.
const studyText=load=>'Study '+dur(load.sum)+(load.overlap?', '+dur(load.overlap)+' overlaps':'')
const hours=(date,test)=>P.on(date).blocks.filter(b=>P.busy(b)&&b.end!=null&&test(b)).reduce((n,b)=>n+b.end-b.start,0)
const isClass=b=>b.kind==='class'
const shown=date=>P.on(date).blocks.filter(b=>!(settings.planning?.hideExams&&b.origin==='exam')&&!(hideCompleted&&date===today()&&past(date,b)))
const badDay=d=>d.kind==='normal'?'':d.kind==='outside-term'?d.label:(d.kind==='exam'?'Exam week':'Holiday')+(d.label&&!/^(holiday|exam week)$/i.test(d.label)?', '+d.label:'')

function strip(){
 const days=weekDays(st.date),here=days.includes(today())
 return'<nav class="f02-week" aria-label="Week"><div class="f02-weekBar">'+K.button('',{kind:'only quiet',iconName:'chevron-right',attrs:{'data-week':-7,'aria-label':'Previous week'}})+'<strong>'+esc(ui.date(days[0],{day:'numeric',month:'short'}))+' – '+esc(ui.date(days[6],{day:'numeric',month:'short'}))+'</strong>'+K.button('',{kind:'only quiet',iconName:'chevron-right',attrs:{'data-week':7,'aria-label':'Next week'}})+(here?'':K.button('This week',{small:true,attrs:{'data-day':today()}}))+'</div><div class="f02-strip" data-scroll="strip">'+
 days.map(date=>{
  const d=P.on(date),classes=d.blocks.filter(b=>isClass(b)&&P.busy(b)).length,load=P.load(date),study=load.sum,exam=d.blocks.some(b=>b.origin==='exam'),off=badDay(d),pending=st.plan?.placed.some(p=>p.date===date)
  // The bar runs from 00:00 to 24:00, and a block from the night before fills its morning part.
  const map=[...P.on(P.addDays(date,-1)).blocks.filter(b=>P.busy(b)&&b.end>1440).map(b=>[b,0,b.end-1440]),...d.blocks.filter(b=>P.busy(b)&&b.end!=null).map(b=>[b,b.start,b.end])].map(([b,from,to])=>{const l=Math.max(0,from/14.4),r=Math.min(100,to/14.4);return r>l?'<i class="'+(P.studies(b)?'study':b.kind)+(st.filter&&b.subjectId!==st.filter?' dim':'')+'" style="left:'+l.toFixed(1)+'%;width:'+(r-l).toFixed(1)+'%"></i>':''}).join('')
  const text=off||(classes?ui.plural(classes,'class','classes'):study?'':d.blocks.length?ui.plural(d.blocks.length,'block'):'Free'),more=study?studyText(load):'',facts=[classes&&ui.plural(classes,'class','classes'),more].filter(Boolean).join(' · ')
  return'<button type="button" data-day="'+date+'" aria-pressed="'+(date===st.date)+'"'+(date===today()?' aria-current="date"':'')+(facts?' title="'+esc(facts)+'"':'')+' aria-label="'+esc([ui.date(date,{weekday:'long',day:'numeric',month:'long'}),date===today()&&'today',text,more,exam&&'exam',pending&&'suggestions waiting'].filter(Boolean).join(', '))+'"><span><small>'+esc(ui.date(date,{weekday:'short'}))+'</small><strong>'+S.parseDay(date).getDate()+'</strong>'+(exam?'<em>Exam</em>':'')+'</span><span class="f02-map">'+map+'</span><span class="f02-load">'+[text&&esc(text),study&&esc(dur(study))+'<span class="f02-unit"> study</span>'].filter(Boolean).join('<br>')+'</span></button>'
 }).join('')+'</div></nav>'
}

function row(date,b,carry){
 const ref=id(date,b),own=mine(b),on=live(date,b),done=past(date,b),small=phone.matches||touch.matches,off=b.state==='skipped'||b.suspended,subject=S.subjects.get(b.subjectId),edit=(field,html,cls='')=>own&&!(small&&(['type','room'].includes(field)||cls==='f02-code'))?'<button type="button" class="f02-edit '+cls+'" data-edit="block:'+esc(ref)+':'+field+'">'+html+'</button>':'<span class="'+cls+'">'+html+'</span>'
 const time=b.start==null?'All day':'<b>'+P.clock(b.start)+'</b>'+(b.end==null?'':'<i>–</i><span>'+P.clock(b.end)+'</span>')
 const title=b.title&&b.title!==subject?.code?edit('title',esc(b.title),'title'):subject?edit('subject',esc(subject.code)+(subject.name?' <small>'+esc(subject.name)+'</small>':''),'title'):edit('title',esc(called(b)),'title')
 const badges=[]
 if(on)badges.push(K.badge('Now','good'))
 if(b.suspended)badges.push(K.badge('Suspended'))
 else if(b.state==='skipped')badges.push(K.badge(b.cancelled?'Cancelled':weeklySkip(date,b)?'Skipped '+lower(everyOf(date,b)):'Skipped'))
 if(moved(b)&&!off)badges.push(K.badge(movedText(b)))
 if(b.source==='auto')badges.push('<span class="fx-badge auto" title="'+esc(b.reason||'')+'">Auto</span>')
 const clash=loud(date,b);if(clash.length&&own)badges.push('<button type="button" class="fx-badge warn" data-clash="'+esc(ref)+'">Clashes with '+esc(others(date,clash))+'</button>')
 const kept=quiet(date,b);if(kept.length&&own)badges.push(K.badge('Overlaps '+others(date,kept)))
 const o=done&&P.studies(b)?P.outcome(date,b.id):null
 const chips=own?S.links.chips('block',ref):'',facts=own?S.facts.for('block',ref):[]
 const swap=b.state==='skipped'&&date>=today()&&!b.cancelled&&['study','revision'].includes(b.kind)&&!S.links.dismissed('replace:'+date+':'+b.id)&&P.replacement(date,b.id)
 const elapsed=on?((b.date===today()?now():now()+1440)-b.start)/(b.end-b.start):0,left=on?b.end-(b.date===today()?now():now()+1440):0
 const open=b.origin==='exam'?'exam:'+b.examId:'feature:attendance'
 return'<li class="f02-row '+(on?'now ':'')+(done?'past ':'')+(off?'off ':'')+b.kind+dim(b)+'" data-ref="block:'+esc(ref)+'" tabindex="0"'+tone(b)+' aria-label="'+esc([called(b),carry?'until '+P.clock(b.end):span(b),typeName(b),on&&'now',b.suspended?'suspended':b.state==='skipped'&&'skipped'].filter(Boolean).join(', '))+'">'+
  '<div class="f02-time">'+(own&&!carry?edit('time',time):time)+'</div><div class="f02-body">'+title+'<div class="fx-meta">'+(b.title&&b.title!==subject?.code&&subject?edit('subject',esc(subject.code),'f02-code'):'')+edit('type',esc(typeName(b)))+(b.room?edit('room','Room '+esc(b.room)):'')+(b.end!=null?'<span>'+dur(b.end-b.start)+(b.end>1440?', ends next day':'')+'</span>':'')+(carry?'<span>From '+esc(ui.date(date,{weekday:'long'}))+'</span>':'')+(b.origin==='dated'?'<span>Only '+esc(short(date))+'</span>':'')+(b.reason&&b.source==='auto'?'<span>'+esc(b.reason)+'</span>':'')+'</div>'+
  (badges.length||chips||facts.length?'<div class="f02-badges">'+badges.join('')+facts.map(f=>'<button type="button" class="st-fact '+esc(f.tone||'')+'"'+(f.open?' data-open="'+esc(f.open)+'"':'')+(f.why?' title="'+esc(f.why)+'"':'')+'>'+esc(f.text)+'</button>').join('')+chips+'</div>':'')+
  (b.kind==='buffer'&&!off?bufferSeg(ref,b):'')+
  (swap?'<div class="f02-swap fx-proposed"><span>Free on '+esc(short(swap.date))+', '+P.clock(swap.start)+'–'+P.clock(swap.end)+'</span>'+K.button('Use it',{small:true,attrs:{'data-swap':ref}})+K.button('Not now',{small:true,kind:'quiet',attrs:{'data-noswap':ref}})+'</div>':'')+
  (on?'<div class="f02-left"><span class="f02-track"><i style="width:'+(elapsed*100).toFixed(1)+'%"></i></span>'+(settings.showTimeRemaining===false?'':'<strong>'+dur(left)+' left</strong>')+'</div>':'')+'</div><div class="f02-acts">'+
  (own?(on&&P.studies(b)?K.button('Start',{kind:'primary',iconName:'play',attrs:{'data-start':ref}}):'')+
   (b.suspended?K.button('Class is on',{small:true,attrs:{'data-on':ref}}):b.state==='skipped'?K.button(weeklySkip(date,b)?'Restore '+lower(everyOf(date,b)):'Restore',{small:true,attrs:{'data-skip':ref}}):o?(o.source==='session'?K.badge('Followed, from a session','good'):outcomeSeg(ref,o)):!done&&b.skippable!==false&&!carry?K.button('Skip',{small:true,kind:'quiet',attrs:{'data-skip':ref}}):'')+
   K.button('',{kind:'quiet',small:true,iconName:'ellipsis',attrs:{'data-pop':ref,'aria-label':'Options for '+name(b)}})
  :K.button(b.origin==='exam'?'Open exam':'Open attendance',{small:true,kind:'quiet',attrs:{'data-open':open}}))+'</div></li>'
}
const outcomeSeg=(ref,o)=>'<div class="fx-seg f02-outcome" role="group" aria-label="Did you follow this block?">'+[[1,'Followed'],[0,'Missed']].map(([v,l])=>'<button type="button" data-outcome="'+v+'" data-for="'+esc(ref)+'" aria-pressed="'+(o.followed===!!v)+'">'+l+'</button>').join('')+'</div>'
// An empty choice hides an older weekly one for this date.
const noBuffer=(date,b)=>bufferChoices[place(date,b.id)?.key]||settings.defaultBuffer?'':null
const bufferSeg=(ref,b)=>'<div class="fx-seg f02-buffer" role="group" aria-label="Use this buffer for">'+[['study','Study'],['break','Break'],['hobby','Free time']].map(([v,l])=>'<button type="button" data-buffer="'+v+'" data-for="'+esc(ref)+'" aria-pressed="'+((b.buffer||settings.defaultBuffer)===v)+'">'+l+'</button>').join('')+'</div>'+(!b.buffer&&settings.defaultBuffer?'<small class="fx-note">Default from Settings</small>':'')

function gapRow(g,used){
 const t=planTasks().find(r=>!used.has(r.task.id)&&!P.placed('task:'+r.task.id)&&P.left(r.task)<=g.minutes&&(!r.task.dueDate||r.task.dueDate>=g.date)),nowFree=g.date===today()&&g.start<=now()+5&&!P.current()
 if(t)used.add(t.task.id)
 return'<li class="f02-gap'+(nowFree?' now':'')+'"><div class="f02-time"><span>'+P.clock(g.start)+'<i>–</i>'+P.clock(g.end)+'</span></div><div class="f02-body"><span>'+(nowFree?'Free now, ':'Free ')+dur(g.minutes)+'</span>'+(t?' <span class="fx-meta">Fits '+esc(t.task.task)+', '+dur(P.left(t.task))+'</span>':'')+'</div><div class="f02-acts">'+(t?K.button('Plan it',{small:true,kind:'quiet',attrs:{'data-fit':t.task.id,'data-at':g.date+'|'+g.start,'aria-label':'Plan '+t.task.task+' at '+P.clock(g.start)}}):'')+K.button('Fill',{small:true,kind:'quiet',attrs:{'data-fill':g.date+'|'+g.start+'|'+g.end,'aria-label':'Fill the gap at '+P.clock(g.start)}})+'</div></li>'
}
const planIndex=p=>st.plan.placed.indexOf(p)
const proposalRow=p=>'<li class="f02-row fx-proposed" data-ref="plan:'+esc(p.id)+'" style="--tone:'+esc(S.subjects.get(p.item.subjectId)?.color||'var(--blue)')+'"><div class="f02-time"><b>'+P.clock(p.start)+'</b><i>–</i><span>'+P.clock(p.end)+'</span></div><div class="f02-body"><span class="title">'+esc(itemName(p.item))+'</span><div class="fx-meta"><span class="fx-badge auto">Suggested</span><span>'+esc(p.reason)+'</span></div></div><div class="f02-acts">'+K.button('Accept',{small:true,attrs:{'data-accept':planIndex(p)}})+K.button('Drop',{small:true,kind:'quiet',attrs:{'data-drop':planIndex(p)}})+'</div></li>'

function agenda(){
 const date=st.date,blocks=shown(date),carry=P.on(P.addDays(date,-1)).blocks.filter(b=>P.busy(b)&&b.end>1440&&!(hideCompleted&&past(b.date,b))),plan=(st.plan?.placed||[]).filter(p=>p.date===date)
 if(!blocks.length&&!carry.length&&!plan.length){
  if(P.on(date).blocks.length)return K.empty('Everything here is finished and hidden.',K.button('Show finished blocks',{attrs:{'data-do':'finished'}}),'circle-check')
  return K.empty('Nothing planned on '+ui.date(date,{weekday:'short'}),'<div class="fx-actions">'+K.button('Add block',{kind:'primary',iconName:'plus',attrs:{'data-do':'add'}})+(P.hasTimetable()?K.button('Copy a day',{attrs:{'data-do':'copy'}}):'')+'</div>','calendar-days')
 }
 const used=new Set((st.plan?.placed||[]).filter(p=>p.item.kind==='task').map(p=>todos.find(t=>'task:'+t.id===String(p.item.key).split('#')[0])?.id)),items=[...carry.map(b=>({at:-1,html:row(b.date,b,true)})),...blocks.map(b=>({at:b.start??-.5,html:row(date,b)})),...plan.map(p=>({at:p.start,html:proposalRow(p)})),
  ...P.gaps(date).flatMap(g=>plan.filter(p=>p.start<g.end&&p.end>g.start).reduce((list,p)=>list.flatMap(x=>p.start>=x.end||p.end<=x.start?[x]:[{...x,end:p.start},{...x,start:p.end}].filter(y=>y.end-y.start>=P.settings().minGapMin).map(y=>({...y,minutes:y.end-y.start}))),[g])).map(g=>({at:g.start+.5,html:gapRow(g,used)}))]
 return'<ol class="f02-agenda">'+items.sort((a,b)=>a.at-b.at).map(x=>x.html).join('')+'</ol>'
}

// ---------- Hours view ----------

const PX=1.15,textScale=()=>(parseFloat(getComputedStyle(document.documentElement).fontSize)||16)/16
function lanes(list){
 const out=new Map();let group=[],end=-1
 const close=()=>{const ends=[];for(const b of group){let i=ends.findIndex(e=>e<=b.start);if(i<0)i=ends.length;ends[i]=b.end;out.set(b,{i,n:0})}for(const b of group)out.get(b).n=ends.length;group=[]}
 for(const b of list){if(b.start>=end)close();group.push(b);end=Math.max(group.length===1?0:end,b.end)}
 close();return out
}
function range(){
 const o=P.settings(),list=[...shown(st.date),...(st.plan?.placed||[]).filter(p=>p.date===st.date)].filter(b=>b.start!=null),carry=P.on(P.addDays(st.date,-1)).blocks.some(b=>P.busy(b)&&b.end>1440)
 return{from:Math.floor(Math.min(carry?0:1440,P.mins(o.start),...list.map(b=>b.start),st.date===today()?Math.max(0,now()):1440)/60)*60,to:Math.ceil(Math.max(P.mins(o.end),...list.map(b=>b.end??b.start+30))/60)*60}
}
function grid(){
 const date=st.date,{from,to}=range(),blocks=shown(date),timed=blocks.filter(b=>b.start!=null),solid=timed.filter(b=>P.busy(b)),lane=lanes(solid)
 const box=(b,extra)=>'top:'+((b.start-from)*PX).toFixed(1)+'px;height:'+Math.max(22,((b.end??b.start+20)-b.start)*PX-3).toFixed(1)+'px;'+extra
 // The current time takes the place of an hour label it would cover.
 const near=h=>date===today()&&now()-h>=-6&&now()-h<=24
 const all=blocks.filter(b=>b.start==null),carry=P.on(P.addDays(date,-1)).blocks.filter(b=>P.busy(b)&&b.end>1440)
 return(all.length?'<ol class="f02-agenda">'+all.map(b=>row(date,b)).join('')+'</ol>':'')+'<div class="f02-hours" data-grid="'+from+'" style="height:'+((to-from)*PX).toFixed(0)+'px">'+
  Array.from({length:(to-from)/60},(_,i)=>'<div class="f02-hour" style="top:'+(i*60*PX).toFixed(1)+'px">'+(near(from+i*60)?'':'<span>'+P.clock(from+i*60)+'</span>')+'</div>').join('')+
  '<div class="f02-lane">'+P.gaps(date).map(g=>'<div class="f02-free" style="'+box(g,'')+'"><span>Free '+dur(g.minutes)+'</span></div>').join('')+
  carry.map(b=>'<div class="f02-block carry" style="'+box({start:0,end:b.end-1440},'--tone:'+(color(b)||'var(--muted)'))+'"><strong>'+esc(name(b))+'</strong><span>until '+P.clock(b.end)+'</span></div>').join('')+
  timed.map(b=>{
   const l=lane.get(b)||{i:0,n:1},own=mine(b),on=live(date,b),len=(b.end??b.start+20)-b.start,clash=loud(date,b),kept=quiet(date,b)
   // A short block has one line, and a narrow one few, so what matters most comes first there. `lines` is what fits under the name.
   const tight=len>=38&&len<90&&l.n>1,lines=tight&&Math.max(1,Math.floor(((len*PX-3-(on?12:10)-1)/textScale()-17.5)/15+.1))
   const use=b.kind==='buffer'&&!unnamed(b)&&USE[b.buffer]||'',room=esc(b.room||''),state=b.suspended?'Suspended':b.state==='skipped'?'Skipped':on?tight&&clash.length?'Clash · '+dur(b.end-now())+' left':dur(b.end-now())+' left'+(clash.length?' · Clash':''):clash.length?'Clash':kept.length?'Overlaps '+esc(others(date,kept)):''
   return'<div class="f02-block '+(P.studies(b)?'study ':'')+b.kind+(on?' now':'')+(past(date,b)?' past':'')+(P.busy(b)?'':' off')+(len<38?' slim':tight?' tight':'')+dim(b)+'" tabindex="0" role="group" data-ref="block:'+esc(id(date,b))+'"'+(own&&P.busy(b)&&b.adjustable!==false&&b.end!=null?' data-drag="'+esc(id(date,b))+'"':'')+(own?'':' data-open="'+(b.origin==='exam'?'exam:'+esc(b.examId):'feature:attendance')+'"')+' style="'+box(b,'left:'+(l.i/l.n*100).toFixed(2)+'%;width:calc('+(100/l.n).toFixed(2)+'% - 4px);--tone:'+esc(color(b)||'var(--muted)'))+'" aria-label="'+esc([called(b),span(b),typeName(b),on&&'now',b.suspended?'suspended':b.state==='skipped'&&'skipped',clash.length&&'clashes with '+others(date,clash),kept.length&&'overlaps '+others(date,kept)].filter(Boolean).join(', '))+'"><strong>'+esc(called(b))+'</strong><span class="f02-when"'+(tight?' style="-webkit-line-clamp:'+lines+'"':'')+'>'+(len<38||tight?[state,span(b),use,room]:[span(b),use,room,state]).filter(Boolean).join(' · ')+'</span>'+(own&&P.busy(b)&&b.adjustable!==false&&b.end!=null?'<i data-edge></i>':'')+'</div>'
  }).join('')+(st.plan?.placed||[]).filter(p=>p.date===date).map(p=>'<div class="f02-block fx-proposed" style="'+box(p,'--tone:var(--blue)')+'"><strong>'+esc(itemName(p.item))+'</strong><span class="f02-when">Suggested · '+P.clock(p.start)+'–'+P.clock(p.end)+'</span></div>').join('')+'</div>'+
  (date===today()&&now()>=from&&now()<to?'<div class="f02-line" style="top:'+((now()-from)*PX).toFixed(1)+'px"><span>'+P.clock(now())+'</span></div>':'')+'</div><p class="fx-note f02-tip">Tap a free time to add a block.<span> Drag a block to move it, or its lower edge to change its length.</span></p>'
}
// A mouse drag changes this date only, in 5 minute steps.
host.addEventListener('pointerdown',e=>{
 const t=/** @type {Element} */(e.target),el=/** @type {any} */(t.closest('[data-drag]'));if(!el||e.button||e.pointerType!=='mouse'||innerWidth<820)return
 const{date,b}=find(el.dataset.drag);if(!b)return
 const edge=t.matches('[data-edge]'),y=e.clientY,label=el.querySelector('.f02-when'),text=label.textContent,top=el.offsetTop,height=el.offsetHeight
 let by=0,active=false
 const at=()=>edge?{start:b.start,end:Math.max(b.start+5,b.end+by)}:{start:b.start+by,end:b.end+by}
 const move=ev=>{
  if(!active&&Math.abs(ev.clientY-y)<4)return
  if(!active){active=st.dragging=true;el.classList.add('st-dragging');el.setPointerCapture(e.pointerId)}
  by=Math.round((ev.clientY-y)/PX/5)*5
  if(!edge)by=Math.max(-b.start,Math.min(1435-b.start,by))
  if(edge)el.style.height=Math.max(12,height+by*PX)+'px';else el.style.top=top+by*PX+'px'
  label.textContent=P.clock(at().start)+'–'+P.clock(at().end)
 }
 const end=ev=>{
  removeEventListener('pointermove',move);removeEventListener('pointerup',end);removeEventListener('pointercancel',end);removeEventListener('keydown',cancel,true)
  st.dragging=false
  if(!active)return
  el.classList.remove('st-dragging');st.dragged=Date.now()
  if(ev.type==='pointerup'&&by)setTime(date,b,plain(at()));else label.textContent=text
  draw()
 }
 const cancel=ev=>{if(ev.key==='Escape'){ev.stopPropagation();end({type:'cancel'})}}
 addEventListener('pointermove',move);addEventListener('pointerup',end);addEventListener('pointercancel',end);addEventListener('keydown',cancel,true)
})

// ---------- Side panels ----------

function planPanel(){
 const p=st.plan&&st.plan.week===weekDays(st.date)[0]?st.plan:null,over=weekOver(),o=P.settings()
 const tools=K.button(o.start+'–'+o.end,{small:true,kind:'quiet',iconName:'clock-3',attrs:{'data-do':'settings','aria-label':'Planning hours, '+o.start+' to '+o.end}})
 let html=''
 if(!p){
  const days=weekDays(st.date),from=days[0]<today()?today():days[0],free=over?0:P.capacity(from,days[6]).minutes,left=S.subjects.list().map(x=>Math.max(0,under(x,days,[]))).reduce((a,b)=>a+b,0)
  html=over?'<p class="fx-note">This week is over.</p>':'<div class="f02-pair">'+K.stat('Time you can plan',dur(free))+K.stat('Left to reach targets',dur(left))+'</div><p class="fx-note">Plan my week suggests blocks for due tasks, exam topics and subjects under target. Nothing is added until you accept it.</p>'
 }else{
  let day=''
  if(!p.placed.length&&!p.unplaced.length)html=K.empty('Nothing to plan. Tasks, topics and targets are covered this week.')
  else if(!p.placed.length&&!dates(p.from,p.to).some(d=>P.gaps(d).length))html='<p>No free gap of '+o.minGapMin+' min before '+esc(ui.date(P.addDays(p.to,1),{weekday:'short'}))+'.</p>'+K.button('Change planning hours',{attrs:{'data-do':'settings'}})
  html+=p.placed.length?'<ol class="f02-plan" data-scroll="plan">'+p.placed.map((x,i)=>{
   const head=x.date===day?'':'<li class="f02-planDay">'+esc(short(x.date))+'</li>';day=x.date
   return head+'<li class="fx-proposed" data-id="'+esc(x.id)+'">'+(x.editing?'<div class="f02-two"><label>Day<select class="fx-input" name="day" data-plan-day="'+i+'">'+dates(p.from,p.to).map(d=>'<option value="'+d+'"'+(d===x.date?' selected':'')+'>'+esc(short(d))+'</option>').join('')+'</select></label><label>Time<input class="fx-input" name="time" data-plan-time="'+i+'" value="'+span(x)+'"></label></div>':'<div><span class="fx-num">'+span(x)+'</span><strong>'+esc(itemName(x.item))+'</strong><small>'+esc(x.reason)+'</small></div>')+(x.problem?'<p class="fx-note fx-warn" role="alert">'+esc(x.problem)+'</p>':'')+'<div class="fx-actions">'+(x.editing?K.button('Save',{small:true,attrs:{'data-save':i}})+K.button('Cancel',{small:true,kind:'quiet',attrs:{'data-change':i}}):K.button('Accept',{small:true,attrs:{'data-accept':i,'aria-label':'Accept '+itemName(x.item)+', '+short(x.date)}})+K.button('Edit',{small:true,kind:'quiet',attrs:{'data-change':i,'aria-label':'Edit '+itemName(x.item)}})+K.button('Drop',{small:true,kind:'quiet',attrs:{'data-drop':i,'aria-label':'Drop '+itemName(x.item)}}))+'</div></li>'
  }).join('')+'</ol>':''
  if(p.unplaced.length)html+='<details data-key="unplaced"'+(p.placed.length?'':' open')+'><summary>'+ui.plural(p.unplaced.length,'item')+' did not fit</summary><ul class="fx-list">'+p.unplaced.map((u,i)=>'<li class="fx-row"><span class="grow"><span class="title">'+esc(itemName(u.item))+'</span><span class="fx-meta">'+esc(u.why)+', needs '+dur(u.item.minutes)+'</span></span>'+(u.split>1?K.button('Split in '+u.split,{small:true,attrs:{'data-split':i}}):'')+'</li>').join('')+'</ul></details>'
 }
 return'<section class="fx-panel f02-side" id="f02-plan"><header><h3 tabindex="-1">'+(p?'Suggested plan':'Free time')+'</h3>'+tools+'</header>'+(p?.placed.length?'<div class="fx-actions f02-all">'+K.button('Accept all '+p.placed.length,{kind:'primary',attrs:{'data-do':'acceptAll'}})+K.button('Close plan',{kind:'quiet',attrs:{'data-do':'closePlan'}})+'</div>':p?'<div class="fx-actions f02-all">'+K.button('Close plan',{kind:'quiet',attrs:{'data-do':'closePlan'}})+'</div>':'')+html+'</section>'
}
function balance(){
 const days=weekDays(st.date),from=days[0],to=days[6]
 const rows=S.subjects.list().map(x=>{
  const done=S.sessions.total({from,to,subjectId:x.id}),planned=ahead(days,b=>b.subjectId===x.id)*60,goal=S.targets.week(from,x.id).hours*3600
  return{x,done,planned,goal}
 }).filter(r=>r.done||r.planned||r.goal)
 const top=Math.max(1,...rows.map(r=>Math.max(r.goal*1.02,r.done+r.planned))),klass=days.reduce((n,d)=>n+hours(d,isClass),0),sum=k=>rows.reduce((n,r)=>n+r[k],0)
 // Study of an archived subject, or without one, has no row here but is part of the week.
 const all=S.sessions.total({from,to}),next=ahead(days,()=>true)*60,rest=[all-sum('done')>=60&&ui.hours(all-sum('done'))+' done',next-sum('planned')>=60&&ui.hours(next-sum('planned'))+' planned'].filter(Boolean)
 return K.panel(rows.length?'<div class="f02-balance">'+rows.map(({x,done,planned,goal})=>{
  const text=ui.hours(done)+' done · '+ui.hours(planned)+' planned'+(goal?' · '+ui.hours(goal)+' target':'')
  return'<button type="button" data-filter="'+esc(x.id)+'" aria-pressed="'+(st.filter===x.id)+'"><span><strong>'+esc(x.code)+'</strong><small>'+esc(text)+'</small></span>'+K.meter({value:done,planned,target:goal,max:top,label:x.code+', '+text,color:x.color})+'</button>'
 }).join('')+'</div><p class="fx-note">Study '+ui.hours(all)+' done and '+ui.hours(next)+' still planned.'+(rest.length?' That includes '+rest.join(' and ')+' for archived subjects or without a subject.':'')+' Classes '+dur(klass)+', counted separately.'+(days.some(d=>P.load(d).overlap)?' Blocks that overlap are added up.':'')+'</p>':K.empty('Add subjects to compare study time with your targets.',K.button('Open settings',{attrs:{'data-open':'feature:settings'}})),{title:'Study against targets',cls:'f02-side',actionsHtml:'<span class="f02-key"><i></i>Done <i class="plan"></i>Planned <b></b>Target</span>'})
}

function notices(){
 const old=oldChanges(),match=S.links.dismissed('block-subjects')?[]:matches(),out=[]
 const note=(html,actions)=>out.push('<div class="f02-notice"><p>'+html+'</p><div class="fx-actions">'+actions+'</div></div>')
 if(old.length)note('<strong>'+ui.plural(old.length,'older change')+(old.length===1?' repeats':' repeat')+' every week.</strong> '+esc(old.slice(0,3).map(c=>(c.slot.title||c.slot.activity)+' '+DAY[c.w].slice(0,3)+' '+c.text).join(', '))+(old.length>3?' and '+(old.length-3)+' more':''),K.button('This week only',{small:true,attrs:{'data-old':'week'}})+K.button('Every week',{small:true,attrs:{'data-old':'every'}})+K.button('Clear',{small:true,kind:'quiet',attrs:{'data-old':'clear'}}))
 if(match.length)note(ui.plural(match.length,'block')+' may belong to one of your subjects.',K.button('Review',{small:true,attrs:{'data-do':'matches'}})+K.button('Not now',{small:true,kind:'quiet',attrs:{'data-do':'noMatches'}}))
 habits(st.date).forEach((h,i)=>note(esc(h.text)+'.',K.button(every(st.date),{small:true,attrs:{'data-habit':i}})+K.button('Not now',{small:true,kind:'quiet',attrs:{'data-habit-later':i}})+K.button('Never ask',{small:true,kind:'quiet',attrs:{'data-habit-never':i}})))
 return out.join('')
}
// The end of a night block, said while it is typed.
const addNote=()=>{
 const a=st.add,t=clockOf(a.start)&&readSpan(a.start,a.end.trim()||undefined),r=a.subject.trim()?readAdd():null
 return[t?.same?SAME+'.':t?.shifted?'Read as '+P.clock(t.start)+' to '+P.clock(t.end)+'.':'',t&&!t.same&&t.end!=null&&t.end<t.start?'Ends next day at '+P.clock(t.end)+', '+dur(t.end+1440-t.start)+' long.':'',r?.days?'Every '+listed(r.days.map(w=>DAY[w].slice(0,3)))+'.':r?.date?'On '+short(r.date)+'.':''].filter(Boolean).join(' ')
}
function addRow(){
 const a=st.add,sel=(v,l,on)=>'<option value="'+esc(v)+'"'+(on?' selected':'')+'>'+esc(l)+'</option>'
 return'<form class="f02-add" novalidate><label class="wide">Subject or name<input class="fx-input" id="f02-name" name="subject" value="'+esc(a.subject)+'" list="f02-codes" autocomplete="off" placeholder="CSE205"></label><label>Start<input class="fx-input" id="f02-start" name="start" value="'+esc(a.start)+'" autocomplete="off"></label><label>End<input class="fx-input" id="f02-end" name="end" value="'+esc(a.end)+'" autocomplete="off"></label><label>Type<select class="fx-input" id="f02-type" name="type">'+TYPES.map(([v,l])=>sel(v,l,v===a.type)).join('')+'</select></label><div class="fx-actions">'+'<button type="submit" class="fx-btn primary"><span>Add</span></button>'+K.button('Close',{kind:'quiet',attrs:{'data-do':'closeAdd'}})+'</div><datalist id="f02-codes">'+S.subjects.list().map(x=>'<option value="'+esc(x.code)+'">'+esc(x.name||'')+'</option>').join('')+'</datalist>'+
  (a.problem?'<p class="fx-note fx-warn" role="alert">'+esc(a.problem)+(a.options||[]).map(o=>' '+K.button(S.subjects.get(o)?.code,{small:true,attrs:{'data-code':S.subjects.get(o)?.code}})).join('')+'</p>':'<p class="fx-note"><strong role="status" data-night>'+esc(addNote())+'</strong>Enter adds the block and opens the next one. Start also takes 9-10.</p>')+'</form>'
}
function entry(){
 const seg=K.seg('repeat',[{id:'week',label:every(st.date)},{id:'once',label:'Only '+ui.date(st.date,{day:'numeric',month:'short'})}],st.repeat,'New blocks repeat')
 return'<div class="f02-entry"><div class="f02-lineRow"><textarea class="fx-input" id="f02-line" rows="'+Math.min(8,Math.max(1,st.line.split('\n').length))+'" aria-label="Type blocks, one on each line" placeholder="'+(phone.matches?'205 mon wed 9-10 class':'Type a block, such as 205 mon wed fri 9-10 class 26-307')+'">'+esc(st.line)+'</textarea>'+(st.add?'':K.button('Add block',{iconName:'plus',attrs:{'data-do':'add','aria-label':'Add block'}}))+'</div>'+(st.add||st.line.trim()?'<div class="f02-repeat"><span>New blocks</span>'+seg+'</div>':'')+(st.add?addRow():'')+'<div id="f02-preview"></div></div>'
}
function dayHead(){
 const date=st.date,d=P.on(date),off=badDay(d),classes=hours(date,isClass),load=P.load(date),free=P.gaps(date).reduce((n,g)=>n+g.minutes,0),follow=d.classWeekday!==d.weekday
 const facts=[classes&&'Classes '+dur(classes),load.sum&&studyText(load),free&&'Free '+dur(free)].filter(Boolean).join(' · ')
 return'<header class="f02-dayHead"><div><h3>'+(date===today()?'Today, ':'')+esc(ui.date(date,{weekday:'long',day:'numeric',month:'long'}))+'</h3><p class="fx-meta">'+(off?K.badge(off,'warn'):'')+(follow?K.badge('Uses '+DAY[d.classWeekday]+'’s classes'):'')+'<span>'+esc(facts||'No time planned')+'</span></p></div>'+K.seg('view',[{id:'list',label:'List'},{id:'hours',label:'Hours'}],st.view)+'</header>'
}
/** @param {boolean} [ahead] draws the hidden section, so it is ready for a tap */
function draw(ahead){
 if(!st.ready||st.dragging)return
 if(st.day!==today()){if(st.date===st.day)st.date=today();st.day=today()}
 currentDay=key(weekday(st.date))
 if(!onScreen()&&ahead!==true){st.dirty=true;return}
 st.dirty=false;st.minute=ui.minute()
 const days=weekDays(st.date),loads=days.map(P.load),study=loads.reduce((n,x)=>n+x.sum,0),shared=loads.reduce((n,x)=>n+x.overlap,0),n=days.reduce((n,d)=>n+P.on(d).blocks.filter(b=>isClass(b)&&P.busy(b)).length,0)
 const ok=K.draw(host,K.head('Schedule',{sub:n||study?ui.plural(n,'class','classes')+' and '+dur(study)+' of study blocks '+inWeekText()+(shared?', '+dur(shared)+' overlaps':''):'Build your week once. It repeats until you change it.',actionsHtml:K.button('Plan my week',{kind:'primary',iconName:'sparkle',attrs:{'data-do':'plan',disabled:weekOver()}})+K.button('Copy day',{attrs:{'data-do':'copy'}})+'<button type="button" class="fx-btn quiet f02-tools" data-do="tools" aria-haspopup="menu"><span>Tools</span>'+K.icon('chevron-down')+'</button>'})+notices()+strip()+
  '<div class="f02-main"><div class="f02-day">'+entry()+'<section class="fx-panel f02-dayPanel" aria-label="Day">'+dayHead()+(st.view==='hours'?grid():agenda())+(!P.term.current()&&S.replaced.has('F11')&&P.hasTimetable()?'<p class="fx-note f02-term">Classes repeat with no end date. '+K.button('Add term dates',{small:true,kind:'quiet',attrs:{'data-do':'term'}})+'</p>':'')+'</section></div><aside>'+planPanel()+balance()+'</aside></div>')
 if(!ok)return
 // The options stay tied to their button, so the same button goes back into the new row.
 const button=pop&&host.querySelector('[data-pop="'+CSS.escape(pop.ref)+'"]')
 if(button&&button!==pop.anchor&&pop.anchor.matches('[data-pop]')){pop.anchor.setAttribute('aria-label',button.getAttribute('aria-label'));button.replaceWith(pop.anchor)}
 preview();pop?.paint()
 centreDay()
 if(st.pulse){const el=host.querySelector('[data-ref="'+CSS.escape(st.pulse)+'"]');st.pulse='';if(el&&!studyReduced())studyPulse(el,4,230)}
}
const onScreen=()=>!!host.closest('.v8-show')||document.body.dataset.activeSub==='schedule'
function centreDay(){
 const on=onScreen()&&st.shown!==st.date&&host.querySelector('.f02-strip [aria-pressed=true]')
 if(on instanceof HTMLElement){st.shown=st.date;const s=on.parentElement;s.scrollLeft=on.offsetLeft-s.clientWidth/2+on.offsetWidth/2}
}
let queued=false
function queue(){if(queued)return;queued=true;queueMicrotask(()=>{queued=false;draw()})}
function go(date){st.date=date;if(st.add&&!st.add.subject)st.add={...defaults(),type:st.add.type};draw()}

// ---------- Block options ----------

/** @type {any} */
let pop=null
function openBlock(ref){
 const found=find(ref);if(!found.b)return showToast('This item was removed','info')
 if(!mine(found.b))return S.open(found.b.origin==='exam'?{kind:'exam',id:found.b.examId}:{feature:'attendance'})
 const anchor=/** @type {HTMLElement} */(host.querySelector('[data-pop="'+CSS.escape(ref)+'"]')||host.querySelector('[data-ref="'+CSS.escape('block:'+ref)+'"]'));if(!anchor)return
 const back=()=>{pop=null;setTimeout(()=>{if(document.activeElement===document.body){const el=host.querySelector('[data-ref="'+CSS.escape('block:'+ref)+'"]');if(el instanceof HTMLElement)el.focus({preventScroll:true})}})}
 const mount=(body,close)=>{
  const paint=()=>{
   const{b}=find(ref);if(!b){close();return}
   const el=document.activeElement,sel=body.contains(el)&&el instanceof HTMLElement?el.dataset.f||el.dataset.p:''
   body.innerHTML=options(ref);if(sel)/** @type {any} */(body.querySelector(':is([data-f="'+sel+'"],[data-p="'+sel+'"]):enabled')||body.querySelector('[data-p]:enabled'))?.focus({preventScroll:true})
  }
  pop={ref,paint,anchor};paint()
  body.onchange=e=>optionChange(ref,e.target)
  body.onclick=e=>{const el=e.target.closest('[data-p]');if(el)optionRun(ref,el.dataset.p,close,el)}
  body.onkeydown=e=>{if(e.key==='Enter'&&e.target.matches('input:not([type=checkbox])')){e.preventDefault();e.target.blur()}}
 }
 if(phone.matches)ui.sheet({title:name(found.b),onClose:back,content:(body,api)=>{body.classList.add('f02-pop');mount(body,api.close)}})
 else ui.popover(anchor,(el,close)=>{
  el.classList.add('f02-pop');mount(el,()=>close())
  const seen=new MutationObserver(()=>{if(!el.isConnected){seen.disconnect();back()}});seen.observe(el.parentElement,{childList:true})
 },{label:'Options for '+name(found.b)})
}
function options(ref){
 const{date,b}=find(ref),btn=(p,label,more={})=>K.button(label,{small:true,...more,attrs:{'data-p':p,...more.attrs}}),field=(f,label,html)=>'<label>'+label+html.replace('>',' data-f="'+f+'">')+'</label>'
 const weekly=b.origin==='weekly',days=weekly?seriesDays(date,b):[],linked=new Set(S.links.for('block',ref).map(l=>l.other.kind+':'+l.other.id)),open=S.taskOrder().map(r=>r.task).filter(t=>!linked.has('task:'+t.id)).slice(0,30)
 const more=S.actions.for('block',ref).filter(a=>!String(a.id).startsWith('f02-'))
 const swap=['study','revision'].includes(b.kind)&&date>=today()&&(b.state==='skipped'&&!b.cancelled||loud(date,b).length)&&P.replacement(date,b.id),run=P.term.current()?.overrides.some(o=>o.date===date&&o.blockId===b.id)
 return'<div class="f02-popHead"><strong>'+esc(name(b))+'</strong><span>'+esc(short(date))+', '+span(b)+nextDay(b.start,b.end)+'</span></div>'+
 (b.start!=null?'<div class="f02-shift" role="group" aria-label="Move on this date"><span>Move</span>'+[-15,15,30].map(n=>btn('by:'+n,(n>0?'+':'−')+Math.abs(n)+' min',{attrs:{disabled:!canShift(b,n)}})).join('')+(b.end==null&&moved(b)?btn('usual','Usual time',{kind:'quiet'}):'')+'</div>'+(b.end==null?'':'<div class="f02-shift" role="group" aria-label="Extend on this date"><span>Extend</span>'+[5,15].map(n=>btn('end:'+n,'+'+n+' min',{attrs:{disabled:!canExtend(b,n),'aria-label':'End '+n+' min later'}})).join('')+(moved(b)?btn('usual','Usual time',{kind:'quiet'}):'')+'</div>'):'')+
 '<div class="fx-actions">'+(P.studies(b)&&date===today()?btn('start','Start',{kind:'primary',iconName:'play'}):'')+(b.suspended?btn('on','Class is on'):run?btn('off','Suspend again'):'')+(b.state==='skipped'?btn('skip',weeklySkip(date,b)?'Restore '+lower(everyOf(date,b)):'Restore'):b.suspended?'':btn('skip','Skip',{attrs:{disabled:b.skippable===false}}))+btn('copy','Duplicate')+'</div>'+
 (b.state==='skipped'&&b.kind==='class'&&!weeklySkip(date,b)?'<div class="fx-seg" role="group" aria-label="Reason">'+[['skip','Skipped'],['cancelled','Class cancelled']].map(([v,l])=>'<button type="button" data-p="reason:'+v+'" aria-pressed="'+((b.skipReason==='cancelled'?'cancelled':'skip')===v)+'">'+l+'</button>').join('')+'</div>':'')+
 (swap?'<div class="f02-swap fx-proposed"><span>Free on '+esc(short(swap.date))+', '+P.clock(swap.start)+'–'+P.clock(swap.end)+'</span>'+btn('swap','Use it')+'</div>':'')+
 '<div class="f02-two">'+field('time','Time on '+esc(ui.date(date,{day:'numeric',month:'short'})),'<input class="fx-input" value="'+span(b)+'">')+(weekly?'':field('date','Date','<input class="fx-input" type="date" value="'+date+'">'))+field('subject','Subject','<select class="fx-input">'+ui.subjectOptions(S.subjects.get(b.subjectId)?.code||'Other')+'</select>')+field('title','Name','<input class="fx-input" maxlength="80" value="'+esc(b.subjectId?b.title||'':b.activity)+'" placeholder="Optional">')+field('type','Type'+(b.kind==='class'&&!b.classType?' · Set type':''),'<select class="fx-input">'+TYPES.map(([v,l])=>'<option value="'+v+'"'+(v===b.kind+(b.kind==='class'&&b.classType?':'+b.classType:'')?' selected':'')+'>'+l+'</option>').join('')+'</select>')+field('room','Room','<input class="fx-input" maxlength="40" value="'+esc(b.room||'')+'" placeholder="Optional">')+'</div><p class="st-error" role="alert" data-error></p>'+
 (weekly?'<p class="fx-note">Subject, name, type and room change '+lower(everyOf(date,b))+'.</p><fieldset class="f02-days"><legend>Repeats</legend>'+[1,2,3,4,5,6,0].map(w=>'<label><input type="checkbox" data-f="day:'+w+'"'+(days.includes(w)?' checked':'')+'><span>'+DAY[w].slice(0,3)+'</span></label>').join('')+'</fieldset>':'<div class="fx-actions">'+btn('weekly','Repeat '+lower(every(date)))+'</div>')+
 '<div class="f02-ticks"><label><input type="checkbox" data-f="adjustable"'+(b.adjustable===false?'':' checked')+'> Adjustable</label><label><input type="checkbox" data-f="skippable"'+(b.skippable===false?'':' checked')+'> Skippable</label></div>'+
 (open.length?'<label class="f02-link">Link a task<select class="fx-input" data-f="task"><option value="">Choose a task</option>'+open.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.task)+'</option>').join('')+'</select></label>':'')+
 '<div class="fx-actions">'+more.map((a,i)=>btn('more:'+i,a.label,{attrs:{disabled:!!a.disabled}})).join('')+btn('delete',weekly?'Delete '+lower(everyOf(date,b)):'Delete',{kind:'danger'})+'</div>'
}
function optionChange(ref,el){
 const{date,b}=find(ref),f=el.dataset.f;if(!f||!b)return
 const error=text=>{const e=el.closest('.f02-pop').querySelector('[data-error]');e.textContent=text;el.setAttribute('aria-invalid',String(!!text))}
 if(f==='time'){const t=parseTime(el.value);if(!t)return error(timeProblem(el.value));error('');return setTime(date,b,plain(t))}
 if(f==='date'){pop=null;ui.closePopover();/** @type {any} */(el.closest('dialog')?.querySelector('.st-close'))?.click();return moveDate(date,b,el.value)}
 if(f.startsWith('day:')){repeatOn(date,b,+f.slice(4));return queue()}
 if(f==='task'){if(el.value){const t=todos.find(t=>String(t.id)===el.value);S.undo.run(t.task+' linked to '+name(b),()=>S.links.add('task-block',{kind:'task',id:t.id},{kind:'block',id:ref}))}return}
 const fields=f==='subject'?subjectFields(b,el.value):f==='title'?nameFields(b,el.value.trim()):f==='type'?typeChange(b,el.value):f==='room'?{room:el.value.trim()||undefined}:{[f]:el.checked}
 S.undo.run(name(b)+' changed',()=>setField(ref,fields))
}
function optionRun(ref,p,close,el){
 const{date,b}=find(ref),[what,v]=p.split(':')
 if(what==='by')return shift(date,b,+v)
 if(what==='end')return extend(date,b,+v)
 if(what==='usual'){const at=place(date,b.id);return P.change(date,b.id,{shift:at&&adjustments[at.key]?at.slot.time:null},{message:name(b)+' back at its usual time on '+short(date)})}
 if(what==='skip')return toggleSkip(date,b)
 if(what==='reason')return P.change(date,b.id,{skip:v})
 if(what==='more'){close();return S.actions.for('block',ref).filter(a=>!String(a.id).startsWith('f02-'))[+v]?.run(el)}
 close()
 if(what==='start')start(date,b)
 else if(what==='on'||what==='off')classOn(date,b,what==='on')
 else if(what==='copy')duplicate(date,b)
 else if(what==='weekly')makeWeekly(date,b)
 else if(what==='swap')useReplacement(date,b)
 else if(what==='delete')remove(date,b)
}
function clashMenu(el,ref){
 const{date,b}=find(ref),len=b.end-b.start,gaps=P.gaps(date,{min:len}),g=gaps.find(x=>x.start>=b.start)||gaps[0],swap=['study','revision'].includes(b.kind)&&date>=today()&&P.replacement(date,b.id)
 ui.menu(el,[{label:'Keep both',detail:'They stay marked as overlapping',run:()=>{const list=loud(date,b);S.undo.run(name(b)+' and '+others(date,list)+' both kept',()=>{for(const o of list)S.links.dismiss(clashKey(b,o))})}},
  {label:g?'Shift to '+P.clock(g.start):'Shift',detail:g?'Only '+short(date):'No free time that long on this day',disabled:!g,run:()=>setTime(date,b,plain({start:g.start,end:g.start+len}))},
  swap&&{label:'Move to '+short(swap.date)+', '+P.clock(swap.start),run:()=>useReplacement(date,b)}],'Clash')
}
function fillMenu(el,value){
 const[date,a,z]=value.split('|'),from=+a,room=+z-from
 const list=planTasks().filter(r=>P.left(r.task)<=room&&!P.placed('task:'+r.task.id)&&(!r.task.dueDate||r.task.dueDate>=date)).slice(0,5)
 ui.menu(el,[...list.map(r=>({label:r.task.task,detail:dur(P.left(r.task))+(r.task.estimatedMinutes?'':', default length'),run:()=>fit(r.task.id,date,from)})),
  {label:'Study block',detail:'Choose a subject',run:()=>{st.repeat='once';openAdd({start:P.clock(from),end:P.clock(from+Math.min(room,60)),type:'study'})}},{label:'Other block',run:()=>openAdd({start:P.clock(from),end:P.clock(from+Math.min(room,60))})}],'Fill this gap')
}
function fit(taskId,date,from){
 const r=planTasks().find(x=>String(x.task.id)===String(taskId));if(!r)return
 const item=taskItem(r,0);acceptOne({id:item.key,item,date,start:from,end:from+item.minutes,reason:'Fits this gap'})
}
function acceptOne(p){const r=P.accept([p],{label:itemName(p.item)+' planned at '+P.clock(p.start)});if(r.ok)st.pulse='block:'+p.date+'~'+r.blocks[0].id;else if(r.taken?.length)showToast(r.problem,'info');queue()}
function tools(el){
 const term=P.term.current()
 ui.menu(el,[{label:'Export calendar',run:exportCalendar},{label:'Print this week',run:()=>printSchedule()},{label:hideCompleted?'Show finished blocks':'Hide finished blocks',run:()=>toggleCompletedBlocks()},{label:settings.planning?.hideExams?'Show exams':'Hide exams',run:()=>S.settings.set('planning.hideExams',!settings.planning?.hideExams,'Exams '+(settings.planning?.hideExams?'shown':'hidden'))},
  attendanceLines().length&&{label:'Build from attendance',run:fromAttendance},term&&useDay().filter(Boolean).length&&{label:'Use another day’s classes',detail:'Only '+short(st.date),run:()=>ui.menu(/** @type {any} */(host.querySelector('[data-do=tools]')),useDay(),'Classes')},
  {label:'Planning hours',run:openPlanning},{label:'Clear changes '+inWeekText(),run:askClear}],'Tools')
}

// ---------- Events ----------

const DO={
 add:()=>openAdd(),closeAdd,lines:commitLines,clearLine:()=>{st.note='';setLine('')},plan:makePlan,copy:()=>openCopy(),tools,settings:openPlanning,finished:()=>toggleCompletedBlocks(),
 acceptAll:()=>acceptPlan([...st.plan.placed]),closePlan:()=>{st.plan=null;draw();/** @type {any} */(host.querySelector('[data-do=plan]'))?.focus()},matches:reviewMatches,noMatches:()=>snooze('Hidden for today','block-subjects',{until:today()}),
 term:()=>S.open({feature:'settings',action:'term'})
}
const withRef=fn=>el=>{const ref=Object.values(el.dataset).find(v=>String(v).includes('~')),{date,b}=find(ref);if(b)fn(date,b,el,ref)}
/** @type {[string, (el: any) => void][]} */
const CLICK=[
 ['[data-do]',el=>DO[el.dataset.do](el)],['[data-day]',el=>go(el.dataset.day)],['[data-week]',el=>go(P.addDays(st.date,+el.dataset.week))],
 ['[data-view]',el=>{st.view=el.dataset.view;try{sessionStorage.setItem('f02-view',st.view)}catch{}draw()}],['[data-repeat]',el=>{st.repeat=el.dataset.repeat;draw()}],
 ['[data-code]',el=>{st.add.subject=el.dataset.code;st.add.problem='';draw();/** @type {any} */(host.querySelector('#f02-name'))?.focus()}],
 ['[data-skip]',withRef(toggleSkip)],['[data-start]',withRef(start)],['[data-on]',withRef((d,b)=>classOn(d,b,true))],['[data-pop]',el=>openBlock(el.dataset.pop)],['[data-clash]',el=>clashMenu(el,el.dataset.clash)],
 ['[data-outcome]',withRef((d,b,el)=>{const v=el.dataset.outcome==='1',o=P.outcome(d,b.id);P.change(d,b.id,{outcome:o.source==='tap'&&o.followed===v?null:v},{message:name(b)+(o.source==='tap'&&o.followed===v?' unmarked':v?' followed':' missed')})})],
 ['[data-buffer]',withRef((d,b,el)=>{const v=el.dataset.buffer,off=b.buffer===v;if(P.change(d,b.id,{buffer:off?noBuffer(d,b):v},{message:name(b)+(off?' has no use set':' is now '+{study:'study time',break:'a break',hobby:'free time'}[v])+' on '+short(d)}).ok&&!off)changed(d,b,'buffer')})],
 ['[data-swap]',withRef(useReplacement)],['[data-noswap]',withRef((d,b)=>snooze('Suggestion hidden','replace:'+d+':'+b.id))],
 ['[data-fit]',el=>{const[d,a]=el.dataset.at.split('|');fit(el.dataset.fit,d,+a)}],['[data-fill]',el=>fillMenu(el,el.dataset.fill)],
 ['[data-accept]',el=>acceptPlan([st.plan.placed[el.dataset.accept]])],['[data-drop]',el=>dropPlan(st.plan.placed[el.dataset.drop])],['[data-split]',el=>splitItem(st.plan.unplaced[el.dataset.split])],
 ['[data-change]',el=>{const p=st.plan.placed[el.dataset.change];p.editing=!p.editing;p.problem='';draw()}],
 ['[data-save]',el=>{const i=el.dataset.save,p=st.plan.placed[i],q=s=>/** @type {any} */(host.querySelector(s+'="'+i+'"]')).value;p.problem=movePlan(p,q('[data-plan-day'),q('[data-plan-time'));draw()}],
 ['[data-filter]',el=>{st.filter=st.filter===el.dataset.filter?'':el.dataset.filter;draw()}],['[data-old]',el=>settleOld(el.dataset.old)],
 ['[data-habit]',el=>{const h=habits(st.date)[el.dataset.habit];always(h.date,h.b.id,h.what)}],['[data-habit-later]',el=>snooze('Hidden for today',habits(st.date)[el.dataset.habitLater].k,{until:today()})],['[data-habit-never]',el=>snooze('This will not be asked again',habits(st.date)[el.dataset.habitNever].k)]
]
host.addEventListener('click',e=>{
 const t=/** @type {Element} */(e.target);if(st.dragged&&Date.now()-st.dragged<250)return
 const button=t.closest('button')
 if(button)for(const[selector,run]of CLICK)if(button.matches(selector)){run(button);return}
 if(t.closest('button,a,input,select,textarea,label,.st-inline,[data-open]'))return
 const item=/** @type {any} */(t.closest('[data-ref^="block:"]'));if(item){openBlock(item.dataset.ref.slice(6));return}
 const area=/** @type {any} */(t.closest('.f02-hours'));if(!area||t.closest('.f02-block'))return
 const at=Math.max(0,Math.min(1425,Math.floor((+area.dataset.grid+(e.clientY-area.getBoundingClientRect().top)/PX)/15)*15))
 openAdd({start:P.clock(at),end:P.clock(at+60)})
})
const night=()=>{const el=host.querySelector('[data-night]'),text=addNote();if(el&&el.textContent!==text)el.textContent=text}
host.addEventListener('input',e=>{
 const el=/** @type {any} */(e.target)
 if(el.id==='f02-line'){
  const first=!st.line.trim();st.line=el.value;grow(el);if(first!==!st.line.trim())draw();else preview()
 }else if(el.closest('.f02-add')){
  if(el.name==='start'&&/\d\s*(-|–|to)\s*\d/.test(el.value)){const t=parseTime(el.value);if(t?.end!=null){st.add.end=P.clock(t.end);host.querySelector('#f02-end').value=st.add.end;st.add.start=P.clock(t.start);night();return}}
  st.add[el.name]=el.value;if(el.name==='subject')st.add.line=false;night()
 }
})
host.addEventListener('change',e=>{
 if(/** @type {Element} */(e.target).id!=='f02-name'||!st.add||!fillAdd())return
 for(const k of ['name','start','end','type']){const el=/** @type {any} */(host.querySelector('#f02-'+k));if(el)el.value=st.add[k==='name'?'subject':k]}
 night()
})
host.addEventListener('submit',e=>{e.preventDefault();commitAdd()})
host.addEventListener('keydown',e=>{
 const el=/** @type {any} */(e.target)
 if(el.id==='f02-line'&&e.key==='Enter'&&!e.shiftKey){e.preventDefault();if(st.line.trim())commitLines()}
 else if(e.key==='Escape'&&el.closest('.f02-add')){e.preventDefault();e.stopPropagation();closeAdd()}
 else if(e.key==='Enter'&&el.matches('[data-plan-time]')){e.preventDefault();/** @type {any} */(host.querySelector('[data-save="'+el.dataset.planTime+'"]')).click()}
})
// A redraw that waited for an open field runs once the field closes.
host.addEventListener('focusout',()=>setTimeout(()=>{if(host.dataset.stale)draw()},30))

// A list in a row saves at its first letter, so the letters typed after it must not reach the page shortcuts.
let chosen=0
host.addEventListener('change',e=>{if(/** @type {Element} */(e.target).matches('.st-inline select'))chosen=Date.now()},true)
window.addEventListener('keydown',e=>{
 if(e.key.length!==1||e.metaKey||e.ctrlKey||Date.now()-chosen>900||!host.contains(/** @type {Node} */(e.target))||/** @type {Element} */(e.target).matches('input,textarea,select'))return
 e.preventDefault();e.stopImmediatePropagation()
},true)
const focused=()=>{const el=document.activeElement?.closest?.('[data-ref^="block:"]');return el instanceof HTMLElement&&host.contains(el)?el.dataset.ref.slice(6):''}
const onBlock=fn=>()=>{const ref=focused(),{date,b}=find(ref);if(b&&mine(b))fn(date,b);else if(b)openBlock(ref)}
for(const[k,label,run,when]of /** @type {[string,string,any,any][]} */([['ArrowLeft','Previous day',()=>go(P.addDays(st.date,-1))],['ArrowRight','Next day',()=>go(P.addDays(st.date,1))],['a','Add block',()=>openAdd()],
 ['Enter','Open the block',()=>openBlock(focused()),focused],['s','Skip or restore the block',onBlock(toggleSkip),focused],['[','Move the block 15 min earlier',onBlock((d,b)=>shift(d,b,-15)),focused],[']','Move the block 15 min later',onBlock((d,b)=>shift(d,b,15)),focused]]))
 S.keys.register({key:k,scope:'schedule',label,run,...(when&&{when:()=>!!when()})})

// ---------- Other features ----------

S.actions.register('block',x=>{
 const ref=x.date+'~'+x.blockId,{b}=find(ref),date=x.date;if(!b)return[]
 return[P.studies(b)&&date===today()&&{id:'f02-start',label:'Start',run:()=>start(date,b)},{id:'f02-skip',label:b.state==='skipped'?'Restore':'Skip on '+short(date),letter:'s',disabled:b.state!=='skipped'&&b.skippable===false,run:()=>toggleSkip(date,b)},
  {id:'f02-later',label:'Move 15 min later',letter:']',disabled:!canShift(b,15),run:()=>shift(date,b,15)},{id:'f02-earlier',label:'Move 15 min earlier',letter:'[',disabled:!canShift(b,-15),run:()=>shift(date,b,-15)},
  {id:'f02-delete',label:b.origin==='weekly'?'Delete '+lower(everyOf(date,b)):'Delete',danger:true,run:()=>remove(date,b)}]
})
for(const kind of ['task','topic'])S.facts.register(kind,'planned',x=>S.links.for(kind,x.id).filter(l=>l.other.kind==='block').flatMap(l=>{const{date,b}=find(String(l.other.id));return b&&date>=today()&&b.state!=='skipped'?[{text:'Planned '+short(date)+' '+P.clock(b.start),tone:'',open:'block:'+l.other.id}]:[]}).slice(0,1))
S.commands.register({id:'plan-week',title:'Plan my week',words:['plan','schedule'],preview:()=>'Suggests study blocks for free time',run:()=>S.open({feature:'schedule',action:'plan'})})
S.commands.register({id:'add-block',title:'Add a schedule block',words:['block','class','timetable'],preview:()=>'Opens a new block',run:()=>S.open({feature:'schedule',action:'add'})})
S.commands.register({id:'export-calendar',title:'Export calendar',words:['ics','calendar'],preview:()=>'Saves an .ics file',run:()=>S.open({feature:'schedule',action:'export'})})
S.onOpen('schedule',t=>{
 if(t.kind==='block'&&t.record)st.date=t.record.date
 else if(t.date)st.date=t.date
 if(t.kind==='block')hideCompleted=false
 draw()
 if(t.action==='plan')makePlan();else if(t.action==='add')openAdd();else if(t.action==='export')exportCalendar();else if(t.action==='copy')openCopy()
})

// Old planned tasks move into links once. The old key stays as it was.
function migrate(){
 const old=S.read('studypro_v7_planned',{});if(dated().planned||!Object.keys(old).length)return
 const rows=[]
 for(const[k,list]of Object.entries(old)){
  const m=/^([a-z]+)-(\d+)$/.exec(k),w=m?DAY.findIndex(d=>d.toLowerCase()===m[1]):-1,slot=w<0?null:P.weekly(w)[+m[2]];if(!slot)continue
  const date=Array.from({length:7},(_,i)=>P.addDays(today(),i)).find(d=>weekday(d)===w)
  for(const t of list)if(todos.some(x=>String(x.id)===String(t)))rows.push({id:'ln-pl-'+t+'-'+slot.id,type:'task-block',from:{kind:'task',id:todos.find(x=>String(x.id)===String(t)).id},to:{kind:'block',id:date+'~'+slot.id},createdAt:Date.now()})
 }
 S.quietly(()=>{
  const have=new Set(S.links.all().map(l=>l.id)),fresh=rows.filter(r=>!have.has(r.id))
  if(fresh.length){S.device.set('snapshot-planned',{at:Date.now(),links:S.links.all(),planned:old});S.write(LINKS,[...S.links.all(),...fresh])}
  editMeta(all=>{all.planned=1})
 })
}

// ---------- Reminders ----------

// Every alert for a date, in the order it would arrive. Blocks of the days before and after take part, so 00:05 still gets its early alert.
// One block gives one alert at a moment. The first one listed wins, and the more specific come first.
function reminderPlan(date=today()){
 const t={before10min:true,before5min:true,blockEnd:true,.../** @type {any} */(smartFeatures.notificationTiming)},warn=!!smartFeatures.breakReminders,lead=+settings.reminderBefore||0,taken=new Set(),out=[]
 const kind=b=>b.kind==='buffer'?b.buffer==='break'?'break':b.buffer==='study'?'study':'buffer':b.kind,word=b=>({class:'class',exam:'exam',break:'break',study:'study block',revision:'revision block'}[kind(b)]||'next block')
 for(const n of [-1,0,1])for(const b of P.on(P.addDays(date,n)).blocks.filter(b=>P.busy(b)&&b.end!=null)){
  const what=word(b),who=unnamed(b)&&b.buffer?bufferName(b):name(b),start=b.start+n*1440,end=b.end+n*1440,clock=P.clock(b.start)
  for(const[on,at,source,title,body,tone,haptic]of /** @type {any[]} */([
   [settings.notifyBreaks&&kind(b)==='break',start,'notifyBreaks','Break time',who+' until '+P.clock(b.end),'success'],
   [settings.notifyBlockStart,start,'notifyBlockStart',(what==='next block'?'Block':what[0].toUpperCase()+what.slice(1))+' starting',who+' begins now','info'],
   [warn&&t.before10min,start-10,'breakReminders','10 minutes until '+(what==='exam'?'your ':what==='next block'?'your ':'')+what,who+' starts at '+clock,'info','light'],
   [warn&&t.before5min,start-5,'breakReminders','5 minutes until '+(what==='exam'?'your ':what==='next block'?'your ':'')+what,who+' starts at '+clock,'info','medium'],
   [lead>0,start-lead,'reminderBefore','Upcoming '+(what==='next block'?'block':what),who+' starts in '+ui.plural(lead,'minute')+', at '+clock,'warning'],
   [warn&&t.blockEnd,end-5,'breakReminders',(what==='next block'?'Block':what[0].toUpperCase()+what.slice(1))+' ending soon',who+' ends in 5 minutes','info']])){
   const k=b.date+'~'+b.id+'|'+at;if(!on||at<0||at>=1440||taken.has(k))continue
   taken.add(k);out.push({date,min:at,at:P.clock(at),title,body,tone,haptic,source,block:b.date+'~'+b.id})
  }
 }
 return out.sort((a,b)=>a.min-b.min)
}
const sent=new Set()
// Two older minute clocks call this, and each alert goes out once.
function remind(){
 if(!notificationsEnabled)return
 const date=today(),m=now()
 for(const x of reminderPlan(date).filter(x=>x.min===m)){
  const k=date+'|'+m+'|'+x.block;if(sent.has(k))continue
  sent.add(k);sendNotification(x.title,x.body,x.tone,'study-'+k);if(x.haptic)hapticFeedback(x.haptic)
 }
 if(sent.size>200)for(const k of [...sent].slice(0,100))sent.delete(k)
}
Object.assign(window,{checkNotifications:remind,scheduleEnhancedNotifications:remind})

// ---------- Names other code still calls ----------

// Old slot keys name a weekday and a position. They act on that weekday in the open week.
const fromSlot=slotKey=>{const i=slotKey.lastIndexOf('-'),w=DAY.findIndex(d=>d.toLowerCase()===slotKey.slice(0,i)),slot=P.weekly(w)[+slotKey.slice(i+1)],date=weekDays(st.date).find(d=>weekday(d)===w);return{date,b:slot&&P.block(date,slot.id)}}
const onSlot=fn=>(slotKey,...rest)=>{const{date,b}=fromSlot(slotKey);if(b)fn(date,b,...rest)}
const dayIndex=text=>DAY.findIndex(d=>d.toLowerCase()===String(text).toLowerCase())
const inWeek=text=>weekDays(st.date).find(d=>weekday(d)===dayIndex(text))
Object.assign(window,{
 renderDayNav(){if(st.ready&&currentDay&&currentDay!==key(weekday(st.date)))st.date=inWeek(currentDay)||st.date;queue()},
 renderSchedule:()=>queue(),renderTimeSlots:()=>queue(),updateScheduleStats:()=>queue(),
 selectScheduleDay(i){const day=[1,2,3,4,5,6,0][i];if(day==null)return;st.date=weekDays(today()).find(d=>weekday(d)===day);jump('schedule');draw()},
 calculateDayStats(dayKey){const date=inWeek(dayKey);if(!date)return{study:0,classes:0,breaks:0};return{study:hours(date,P.studies)/60,classes:P.on(date).blocks.filter(b=>isClass(b)&&P.busy(b)).length,breaks:hours(date,b=>b.kind==='break'||b.kind==='buffer'&&b.buffer==='break')/60}},
 renderSlotActions(slotKey){const{date,b}=fromSlot(slotKey);return b?K.button(b.state==='skipped'?'Restore':'Skip',{small:true,attrs:{'data-skip':id(date,b)}}):''},
 renderBufferChoices(slotKey){const{date,b}=fromSlot(slotKey);return b?bufferSeg(id(date,b),b):''},
 adjustSlot:onSlot((date,b,by)=>shift(date,b,by)),skipSlot:onSlot((date,b)=>skip(date,b)),unskipSlot:onSlot(restore),
 chooseBuffer:onSlot((date,b,v)=>{if(P.change(date,b.id,{buffer:v}).ok)changed(date,b,'buffer')}),undoBuffer:onSlot((date,b)=>P.change(date,b.id,{buffer:noBuffer(date,b)})),
 toggleCompletedBlocks(){S.undo.run(hideCompleted?'Showing finished blocks':'Finished blocks hidden',()=>{hideCompleted=!hideCompleted;saveScheduleState()});queue()},
 resetWeek:askClear,showWeeklyResetSummary:askClear,confirmWeeklyReset:()=>clearChanges(false),
 updateCurrentActivity(){
  const c=P.current(),n=P.next(),put=(k,v)=>{const el=document.getElementById(k);if(el&&el.textContent!==v)el.textContent=v},d=new Date()
  const end=c?(c.date===today()?c.end:c.end-1440)*60-now()*60-d.getSeconds():0
  put('currentBlockTitle',c?called(c):'No active block');put('currentBlockTime',c?span(c):'-');put('currentBlockCountdown',c?Math.floor(end/3600)+':'+String(Math.floor(end/60)%60).padStart(2,'0')+':'+String(end%60).padStart(2,'0'):'-')
  put('nextBlockTitle',n?called(n):'No upcoming');put('nextBlockTime',n?span(n):'-')
  const bar=document.getElementById('currentBlockProgress');if(bar)bar.style.width=c?Math.max(0,100-end/60/(c.end-c.start)*100)+'%':'0%'
 },
 downloadICS:exportCalendar,
 formatDateForICS:date=>localDate(date).replace(/-/g,''),formatDateTimeForICS:utc,
 showDailyPlanner(){st.date=today();st.view='hours';jump('schedule');draw()},
 copyDaySchedule:from=>openCopy(dayIndex(from)),executeCopyDay:(from,to)=>copyDay(dayIndex(from),[dayIndex(to)],'replace').ok,
 openEditScheduleModal(){jump('schedule');openAdd()},addEditSlotRow:()=>openAdd(),editSlotRowHtml:()=>{const was=st.add;st.add=was||defaults();const html=addRow();st.add=was;return html},saveEditScheduleModal(){if(st.add)commitAdd()},
 printSchedule(){jump('schedule');window.print()},
 markBlockFollowed(index,followed){const slot=P.weekly(weekday(today()))[index];if(slot)P.change(today(),slot.id,{outcome:!!followed});updateScheduleAccuracyDisplay()},
 getScheduleAccuracyPercent(){
  const rows=Array.from({length:28},(_,i)=>P.addDays(today(),-i)).flatMap(d=>P.on(d).blocks.filter(b=>P.studies(b)&&past(d,b)).map(b=>P.outcome(d,b.id).followed)).filter(v=>v!==null)
  const total=rows.length+(scheduleAccuracy.total||0),good=rows.filter(Boolean).length+(scheduleAccuracy.followed||0);return total?Math.round(good/total*100):100
 },
 updateScheduleAccuracyDisplay(){const el=document.getElementById('scheduleAccuracyDisplay');if(el)el.textContent=getScheduleAccuracyPercent()+'% of blocks followed'}
})
S.schedule={calendar,reminderPlan,plan:makePlan,open:(date,action)=>S.open({feature:'schedule',date,action})}

// Print shows the whole week as a plain list.
const sheet=document.createElement('div');sheet.className='f02-print';sheet.setAttribute('aria-hidden','true');host.after(sheet)
addEventListener('beforeprint',()=>{sheet.innerHTML=document.body.dataset.activeSub!=='schedule'?'':'<h1>Week of '+esc(ui.date(weekDays(st.date)[0],{day:'numeric',month:'long',year:'numeric'}))+'</h1>'+weekDays(st.date).map(d=>'<section><h2>'+esc(ui.date(d,{weekday:'long',day:'numeric',month:'long'}))+(badDay(P.on(d))?' · '+esc(badDay(P.on(d))):'')+'</h2>'+(P.on(d).blocks.map(b=>'<p><b>'+span(b)+'</b><span>'+esc(called(b))+'</span><span>'+esc([typeName(b),b.room,b.suspended?'Suspended':b.cancelled?'Cancelled':b.state==='skipped'&&'Skipped'].filter(Boolean).join(', '))+'</span></p>').join('')||'<p>Nothing planned</p>')+'</section>').join('')})

const KEYS=['scheduleState_v4',DATES,'study_term_v1','exams_v1','attendanceState_v1','todosState_v4','study_sessions_v1',LINKS,'settings_v4','study_subjects_v1','study_week_targets_v1','study_today_v1']
S.on(KEYS,queue);S.onRefresh(KEYS,queue)
document.addEventListener('studyview',e=>{if(/** @type {CustomEvent} */(e).detail!=='schedule')return;if(st.dirty||!host.firstChild||st.minute!==ui.minute())draw();else centreDay()})
S.tick(()=>{const el=document.activeElement;if(!(host.contains(el)&&el?.matches('input,select,option,textarea')))queue()})
phone.addEventListener('change',queue)
const ready=()=>setTimeout(()=>{st.ready=true;currentDay=key(weekday(st.date));try{migrate()}catch(error){console.warn('[Study] planned tasks were left as they are',error)}st.dirty=true;draw();if(st.dirty)ui.prepare(()=>{if(st.dirty)draw(true)})},0)
if(document.readyState==='complete')ready();else addEventListener('load',ready)
})()
