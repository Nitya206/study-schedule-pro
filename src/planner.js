// What happens on each date, how much time is free, and what to do next. Reads are pure.
;(()=>{
const S=Study,DAY=864e5
const DATES='study_schedule_dates_v1',TERM='study_term_v1',WEEK='study_week_targets_v1',TODAY='study_today_v1'
const names=['sunday','monday','tuesday','wednesday','thursday','friday','saturday']
const pad=n=>String(n).padStart(2,'0')
const mins=text=>{const m=/^(\d{1,2}):(\d{2})$/.exec(String(text??'').trim());return m?+m[1]*60+ +m[2]:null}
const clock=n=>{const m=(n%1440+1440)%1440;return pad(Math.floor(m/60))+':'+pad(m%60)}
const day=key=>S.parseDay(key)
const add=(key,n)=>{const d=day(key);d.setDate(d.getDate()+n);return localDate(d)}
const range=(from,to)=>{const out=[];for(let k=from;k<=to;k=add(k,1))out.push(k);return out}
const between=(from,to)=>Math.round((day(to).getTime()-day(from).getTime())/DAY)
const nowMin=(now=new Date())=>now.getHours()*60+now.getMinutes()
const kindOf=type=>({class:'class',study:'study',revision:'revision',break:'break',buffer:'buffer'}[type]||'other')
const idFor=code=>S.subjects.resolve(code).match==='exact'?S.subjects.resolve(code).id:undefined
const codeFor=id=>S.subjects.get(id)?.code||'Other'
const occupies=b=>b.end!=null&&b.state!=='skipped'&&!b.cancelled&&!b.suspended
const busy=b=>occupies(b)&&b.kind!=='marker'
const studies=b=>occupies(b)&&(b.kind==='study'||b.kind==='revision'||b.kind==='buffer'&&b.buffer==='study')
/** @type {any} */
const P=S.planner={mins,clock,addDays:add}
// A ranking reads the same stored data hundreds of times. Inside one ranking nothing is written, so each value is read once.
/** @type {any} */
let memo=null
const scoped=fn=>(...args)=>{if(memo)return fn(...args);memo={code:new Map(),day:new Map(),pace:new Map(),ready:new Map()};try{return fn(...args)}finally{memo=null}}
const remember=(map,key,make)=>{if(!map.has(key))map.set(key,make());return map.get(key)}
// Due text depends only on the key and today's date, and formatting a date is slow.
const dues={date:'',map:new Map()}
const dueText=key=>{const now=localDate();if(dues.date!==now)Object.assign(dues,{date:now,map:new Map()});return remember(dues.map,key,()=>S.ui.due(key))}
const byCode=code=>memo?remember(memo.code,code,()=>S.subjects.byCode(code)):S.subjects.byCode(code)

// ---------- Settings and term ----------

const defaults={start:'08:00',end:'22:00',capMin:null,minGapMin:30,taskMin:45,protected:[]}
P.settings=()=>({...defaults,...settings.planning})
const terms=()=>({current:null,terms:[],...S.read(TERM,{})})
const term=()=>{const t=terms();return t.terms.find(x=>x.id===t.current)||null}
const saveTerms=(label,fn)=>S.undo.run(label,()=>{/** @type {any} */const t=structuredClone(terms());fn(t);S.write(TERM,t)})
P.term={
 all:()=>terms().terms,
 current:term,
 get:id=>terms().terms.find(x=>x.id===id)||null,
 problem:({name,start,end})=>!String(name||'').trim()?'Enter a term name':!start||!end?'Choose both dates':end<=start?'The term has to end after it starts':'',
 save(fields){
  const problem=P.term.problem(fields);if(problem)return{ok:false,problem}
  const id=fields.id||S.uid('tm-')
  return{...saveTerms('Term dates saved',t=>{
   const old=t.terms.find(x=>x.id===id),next={holidays:[],overrides:[],...old,...fields,id}
   t.terms=old?t.terms.map(x=>x.id===id?next:x):[...t.terms,next]
   t.current=fields.current===false?t.current:id
  }),id}
 },
 use:id=>saveTerms('Term changed',t=>{t.current=id}),
 remove:id=>saveTerms((P.term.get(id)?.name||'Term')+' removed',t=>{t.terms=t.terms.filter(x=>x.id!==id);if(t.current===id)t.current=null}),
 // Pass null to clear a holiday or an override.
 setHoliday(id,fields){
  if(fields&&(!fields.start||(fields.end||fields.start)<fields.start))return{ok:false,problem:'Choose dates in order'}
  return saveTerms(fields?(fields.name||'Holiday')+' saved':(term()?.holidays.find(x=>x.id===id)?.name||'Holiday')+' removed',t=>{
   const now=t.terms.find(x=>x.id===t.current);if(!now)return
   const key=id||S.uid('hd-'),old=now.holidays.find(x=>x.id===key)
   now.holidays=now.holidays.filter(x=>x.id!==key)
   if(fields)now.holidays.push({kind:'holiday',name:'Holiday',...old,...fields,end:fields.end||fields.start,id:key})
   now.holidays.sort((a,b)=>a.start<b.start?-1:1)
  })
 },
 setOverride:(date,{blockId,runs,follows})=>saveTerms(runs?'Class is on':follows==null?'Day restored':'Day changed',t=>{
  const now=t.terms.find(x=>x.id===t.current);if(!now)return
  now.overrides=now.overrides.filter(x=>!(x.date===date&&(blockId?x.blockId===blockId:x.follows!=null)))
  if(runs||follows!=null)now.overrides.push({id:S.uid('ov-'),date,...(blockId&&{blockId,runs:true}),...(follows!=null&&{follows})})
 }),
 dayKind(date){
  const t=term();if(!t)return{kind:'normal'}
  const off=t.holidays.find(h=>date>=h.start&&date<=h.end)
  if(off)return{kind:off.kind,label:off.name}
  return date<t.start||date>t.end?{kind:'outside-term',label:date<t.start?'Before term':'After term'}:{kind:'normal'}
 },
 weeksLeft(){const t=term();return t?Math.max(0,Math.ceil((between(localDate(),t.end)+1)/7)):null}
}

// ---------- Blocks ----------

const changes=()=>S.read(DATES,{days:{}}).days||{}
const legacyChange=(weekday,index)=>{
 const key=names[weekday]+'-'+index
 return{skip:skippedSlots[key]?{reason:'skip'}:null,shift:adjustments[key]||0,buffer:bufferChoices[key]}
}
const times=text=>{
 const[a,b]=String(text||'').split('-'),start=mins(a);let end=mins(b)
 if(end!=null&&start!=null&&end<=start)end+=1440
 return{start,end}
}
const weekly=weekday=>(scheduleData[names[weekday]]?.slots||[]).map((slot,index)=>({slot,index,weekday}))
P.weekly=weekday=>weekly(weekday).map(x=>x.slot)
const slotNo=(weekday,index)=>{
 // Position in weekday and index order, counted from Monday.
 let n=index;for(const w of [1,2,3,4,5,6,0]){if(w===weekday)break;n+=weekly(w).length}
 return 10000+n
}
const cache=new Map();let version=-1,signature='',lastSlots=[],lastLens=[]
const examEnd=x=>x.durationMin||(/ete|end/i.test(x.kind||x.name||'')?180:90)
P.on=date=>{
 // Legacy views and loadScheduleState change these maps or slot arrays without bumping S.version().
 const now=S.version()+'|'+JSON.stringify([skippedSlots,adjustments,bufferChoices,settings?.defaultBuffer])
 const slotsChanged=names.some((d,i)=>{const s=scheduleData[d]?.slots;return s!==lastSlots[i]||(s?.length??-1)!==lastLens[i]})
 if(version!==S.version()||signature!==now||slotsChanged){cache.clear();version=S.version();signature=now;lastSlots=names.map(d=>scheduleData[d]?.slots);lastLens=lastSlots.map(s=>s?.length??-1)}
 if(cache.has(date))return cache.get(date)
 const weekday=day(date).getDay(),t=term(),info=P.term.dayKind(date)
 const overrides=t?.overrides.filter(o=>o.date===date)||[],follow=overrides.find(o=>o.follows!=null)
 const classWeekday=follow?follow.follows:weekday,dated=changes()[date]||{}
 // A copied block starts in the week of the copy and leaves earlier weeks as they were.
 const source=(follow&&classWeekday!==weekday?[...weekly(weekday).filter(x=>kindOf(x.slot.type)!=='class'),...weekly(classWeekday).filter(x=>kindOf(x.slot.type)==='class')]:weekly(weekday)).filter(x=>!x.slot.since||x.slot.since<=date)
 const make=(block,origin,old={})=>{
  const kind=block.kind||kindOf(block.type),id=block.id||'bk-'+date+'-'+block.time,{start,end}=times(block.time)
  const skip=dated.skips?.[id]||old.skip,shift=dated.shifts?.[id]
  const b={...block,id,kind,origin,date,start,end,state:'on',cancelled:false,suspended:false,clashes:[],source:block.source||'student',
   subjectId:block.subjectId||idFor(block.activity),locked:block.locked??block.source!=='auto'}
  if(kind==='buffer')b.buffer=dated.buffers?.[id]??old.buffer??(settings?.defaultBuffer||null)
  if(shift){Object.assign(b,times(shift.time),{state:'shifted',patternTime:block.time,time:shift.time})}
  else if(old.shift&&start!=null){
   Object.assign(b,{start:start+old.shift,end:end==null?null:end+old.shift,state:'shifted',patternTime:block.time})
   b.time=clock(b.start)+(b.end==null?'':'-'+clock(b.end))
  }
  if(skip){b.state='skipped';b.skipReason=skip.reason;b.cancelled=skip.reason==='cancelled'}
  if(kind==='class'&&origin==='weekly'&&info.kind!=='normal'&&!overrides.some(o=>o.runs&&o.blockId===id)){b.suspended=true;b.suspendedBy=info.label}
  return b
 }
 const blocks=source.map(x=>make({slotNo:slotNo(x.weekday,x.index),...x.slot},'weekly',legacyChange(x.weekday,x.index)))
 for(const block of dated.blocks||[])blocks.push(make(block,'dated'))
 for(const c of ttMakeupsOn(date)){
  const start=mins(c.time)
  blocks.push({id:'mk-'+c.slot,kind:'class',type:'class',origin:'makeup',date,activity:String(c.name||'').split(':')[0],subjectId:idFor(String(c.name||'').split(':')[0]),
   courseId:c.subjectId,classType:c.kind,room:c.room,slotNo:c.slot,time:c.time,start,end:start==null?null:start+60,state:'on',cancelled:false,suspended:false,clashes:[],source:'student',locked:true})
 }
 for(const x of exams)if(x.date===date){
  const start=mins(x.time)
  blocks.push({id:'ex-'+x.id,kind:start==null?'marker':'exam',type:'exam',origin:'exam',date,examId:x.id,activity:x.subject,title:x.name,subjectId:x.subjectId||idFor(x.subject),room:x.room,
   start,end:start==null?null:start+examEnd(x),time:x.time||'',state:'on',cancelled:false,suspended:false,clashes:[],source:'student',locked:true})
 }
 blocks.sort((a,b)=>(a.start??-1)-(b.start??-1)||(a.end??-1)-(b.end??-1)||(a.id<b.id?-1:1))
 const solid=blocks.filter(busy)
 for(const a of solid)a.clashes=solid.filter(b=>b!==a&&b.start<a.end&&a.start<b.end).map(b=>b.id)
 const value={date,weekday,classWeekday,...info,blocks}
 cache.set(date,value)
 return value
}
P.block=(date,id)=>P.on(date).blocks.find(b=>b.id===id)||null
P.studies=studies
P.busy=busy
const active=b=>occupies(b)&&b.kind!=='marker'
// Everything running now, with the minutes left. A block that started yesterday keeps its own date.
P.active=(now=new Date())=>{
 const today=localDate(now),m=nowMin(now)
 return[...P.on(today).blocks.filter(b=>active(b)&&b.start<=m&&m<b.end).map(b=>({...b,left:b.end-m})),...P.on(add(today,-1)).blocks.filter(b=>active(b)&&b.end-1440>m).map(b=>({...b,left:b.end-1440-m}))]
}
P.current=now=>P.active(now)[0]||null
// Blocks of the day before or after that share time with this one across midnight.
P.nearClashes=(date,id)=>{
 const b=P.block(date,id);if(!b||!busy(b))return[]
 return[[-1,b.start+1440,b.end+1440],[1,b.start-1440,b.end-1440]].flatMap(([n,from,to])=>P.on(add(date,n)).blocks.filter(x=>busy(x)&&x.start<to&&from<x.end))
}
// The kind of a block as it is used that day.
const typeWords={class:'Class',study:'Study',revision:'Revision',break:'Break',exam:'Exam',marker:'Exam',other:'Other'}
P.typeLabel=b=>{const kind=b.kind||kindOf(b.type);return kind==='buffer'?{break:'Break (buffer)',study:'Study (buffer)',hobby:'Free time (buffer)',free:'Free time (buffer)'}[b.buffer]||'Buffer':typeWords[kind]||'Other'}
// Planned study minutes of a date. `sum` adds every block, `unique` counts shared time once.
P.load=date=>{
 const list=P.on(date).blocks.filter(b=>studies(b)).sort((a,b)=>a.start-b.start)
 let sum=0,unique=0,upTo=-1
 for(const b of list){sum+=b.end-b.start;unique+=Math.max(0,b.end-Math.max(b.start,upTo));upTo=Math.max(upTo,b.end)}
 return{sum,unique,overlap:sum-unique}
}
P.next=(now=new Date())=>P.on(localDate(now)).blocks.find(b=>active(b)&&b.start>nowMin(now))||null
P.classesOn=date=>P.on(date).blocks.filter(b=>b.kind==='class'&&!b.suspended)
P.classesBetween=(from,to,/** @type {any} */{subjectId,blockIds}={})=>range(from,to).flatMap(P.classesOn).filter(b=>(!subjectId||b.subjectId===subjectId)&&(!blockIds||blockIds.includes(b.id)))
P.hasTimetable=()=>names.some((_,w)=>weekly(w).length)

// ---------- Free time ----------

const goalMin=date=>S.targets.day(date)*60
P.gaps=(date,/** @type {any} */{from,until,min}={})=>{
 const o=P.settings(),today=localDate(),now=new Date()
 if(date<today)return[]
 let start=Math.max(mins(o.start)??480,from??0);const close=Math.min(mins(o.end)||1440,until??1440)
 if(date===today)start=Math.max(start,Math.ceil((nowMin(now)+1)/5)*5)
 const taken=P.on(date).blocks.filter(busy).map(b=>[b.start,b.end])
 for(const b of P.on(add(date,-1)).blocks)if(busy(b)&&b.end>1440)taken.push([0,b.end-1440])
 for(const x of o.protected)if(!x.days||x.days.includes(day(date).getDay())){const s=mins(x.start),e=mins(x.end);if(s!=null&&e!=null)taken.push(...(e>s?[[s,e]]:[[s,1440],[0,e]]))}
 taken.sort((a,b)=>a[0]-b[0])
 const out=[],least=min??o.minGapMin
 const push=(a,b)=>{if(b-a>=least)out.push({date,start:a,end:b,minutes:b-a})}
 for(const[a,b]of taken){if(a>start)push(start,Math.min(a,close));start=Math.max(start,b)}
 push(start,close)
 return out
}
P.capacity=(from,to)=>{
 const cap=P.settings().capMin
 // Day totals are the same whatever range they were summed over.
 const done=memo?memo.done??=S.sessions.totals({by:'day'}):S.sessions.totals({from,to,by:'day'})
 const one=date=>{
  const gapMin=P.gaps(date).reduce((n,g)=>n+g.minutes,0),rest=S.targets.isRest(date)
  const capMin=rest?0:cap??goalMin(date)
  // Planned blocks that already started show up as measured time.
  const planned=P.on(date).blocks.filter(b=>studies(b)&&(date>localDate()||b.start>=nowMin())).reduce((n,b)=>n+b.end-b.start,0)
  const plannedMin=planned+Math.round((done[date]||0)/60)
  return{date,gapMin,capMin,plannedMin,freeMin:Math.max(0,Math.min(gapMin,capMin-plannedMin))}
 }
 const days=range(from,to).map(date=>memo?{...remember(memo.day,date,()=>one(date))}:one(date))
 return{minutes:days.reduce((n,d)=>n+d.freeMin,0),days}
}

// ---------- Estimates ----------

const median=list=>{const a=[...list].sort((x,y)=>x-y),i=a.length>>1;return a.length%2?a[i]:(a[i-1]+a[i])/2}
const trackedSec=id=>{
 if(!memo||id==null||id!==id)return S.sessions.total({taskId:id})
 if(!memo.tracked){memo.tracked=new Map();for(const s of S.sessions.list())memo.tracked.set(s.taskId,(memo.tracked.get(s.taskId)||0)+s.durationSec)}
 return memo.tracked.get(id)||0
}
P.tracked=task=>Math.round((trackedSec(task.id)+(+task.accumulatedSeconds||0))/60)
P.estimate=task=>{
 const typed=parseFloat(task.estimatedMinutes)||0
 const done=()=>todos.filter(t=>t.completed).map(t=>({t,actual:P.tracked(t)})).filter(x=>x.actual>=5)
 const finished=(memo?memo.finished??=done():done()).filter(x=>x.t.id!==task.id)
 const pick=(same,scope)=>{
  const list=finished.filter(x=>same(x.t)).sort((a,b)=>String(b.t.completedAt||'').localeCompare(String(a.t.completedAt||''))).slice(0,10)
  if(list.length<3)return null
  if(!typed)return{minutes:Math.max(5,Math.round(median(list.map(x=>x.actual))/5)*5),n:list.length,scope}
  const ratios=list.filter(x=>+x.t.estimatedMinutes>0).map(x=>x.actual/+x.t.estimatedMinutes)
  return ratios.length<3?null:{ratio:Math.round(median(ratios)*10)/10,n:ratios.length,scope}
 }
 const suggestion=pick(t=>t.subject===task.subject&&(t.category||'')===(task.category||''),[task.subject,task.category].filter(Boolean).join(' '))||
  (task.category?pick(t=>t.category===task.category,task.category):null)
 return{minutes:typed||P.settings().taskMin,source:typed?'typed':'default',...(suggestion&&{suggestion})}
}
P.left=task=>Math.max(10,P.estimate(task).minutes-P.tracked(task))
P.topicMinutes=t=>t.estimatedMinutes||({low:60,high:20}[t.confidence]||45)

// ---------- Placement ----------

// The hour with the most measured study for a subject, once it has three sessions.
const bestHour=subjectId=>{
 const list=S.sessions.list({subjectId});if(list.length<3)return null
 const by={};for(const s of list){const h=new Date(s.start).getHours();by[h]=(by[h]||0)+s.durationSec}
 return+Object.entries(by).sort((a,b)=>b[1]-a[1]||+a[0]-+b[0])[0][0]
}
const compare=(a,b)=>{for(let i=0;i<Math.max(a.length,b.length);i++){const x=a[i]??0,y=b[i]??0;if(x!==y)return x<y?-1:1}return 0}
const cut=before=>{const[date,time]=String(before||'').split('T');return before?{date,min:time?mins(time.slice(0,5)):1440}:null}
P.placed=key=>{const[kind,...id]=key.split(':'),ref=id.join(':');return S.links.for(kind,ref).some(l=>l.other.kind==='block'&&(()=>{const[d,b]=String(l.other.id).split('~');return d>=localDate()&&P.block(d,b)?.state!=='skipped'&&P.block(d,b)})())}
P.propose=({items,from=localDate(),to,replace=[]})=>{
 const placed=[],unplaced=[],today=localDate()
 const start=from<today?today:from,o=P.settings()
 const days=range(start,to).map(date=>({date,gaps:P.gaps(date,{min:5}),free:P.capacity(date,date).days[0].freeMin}))
 for(const hold of replace){const d=days.find(x=>x.date===hold.date);if(d)take(d,hold)}
 function take(d,slot){
  d.gaps=d.gaps.flatMap(g=>slot.end<=g.start||slot.start>=g.end?[g]:[{...g,end:slot.start},{...g,start:slot.end}].filter(x=>x.end>x.start).map(x=>({...x,minutes:x.end-x.start})))
  d.free=Math.max(0,d.free-(slot.end-slot.start))
 }
 const list=[...items].sort((a,b)=>a.tier-b.tier||(a.ref?.examId!=null&&a.ref?.examId===b.ref?.examId?(a.last?1:0)-(b.last?1:0):0)||compare(a.order||[],b.order||[])||String(a.before||'9').localeCompare(String(b.before||'9'))||(a.key<b.key?-1:1))
 for(const item of list){
  if(S.links.dismissed(item.key)||P.placed(item.key))continue
  const stop=cut(item.before),begin=cut(item.after),fits=[]
  let longest=0,anyGap=false
  for(const d of days){
   if(stop&&d.date>stop.date||begin&&d.date<begin.date)continue
   for(const g of d.gaps){
    const a=Math.max(g.start,item.window?.start??0,begin&&d.date===begin.date?begin.min===1440?0:begin.min:0)
    const b=Math.min(g.end,item.window?.end??1440,stop&&d.date===stop.date?stop.min:1440)
    if(b-a<Math.min(o.minGapMin,item.minutes))continue
    longest=Math.max(longest,b-a)
    if(b-a<item.minutes)continue
    anyGap=true
    if(d.free>=item.minutes)fits.push({d,start:a,end:b})
   }
  }
  if(!fits.length){
   const why=stop&&(stop.date<today||stop.date===today&&stop.min<=nowMin())?'Due date has passed':anyGap?'Daily limit reached':longest?'Longer than any gap':'No gap before '+S.ui.date(stop&&stop.date<=to?stop.date:to,{weekday:'short',day:'numeric',month:'short'})
   unplaced.push({item,why,...(why==='Longer than any gap'&&longest>=25&&{split:Math.ceil(item.minutes/Math.min(longest,Math.max(25,item.minutes/2)))})})
   continue
  }
  let fit=fits[0],at
  if(item.last){fit=fits.at(-1);at=fit.end-item.minutes}
  else if(!item.before&&['subject','topic'].includes(item.kind)){
   const hour=bestHour(item.subjectId),same=fits.filter(f=>f.d===fit.d)
   if(hour!=null)fit=same.find(f=>f.start<(hour+1)*60&&f.end>hour*60)||fit
  }
  at??=fit.start
  const slot={date:fit.d.date,start:at,end:at+item.minutes}
  take(fit.d,slot)
  placed.push({id:item.key+'@'+slot.date,item,...slot,reason:item.reason||''})
 }
 placed.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.start-b.start)
 return{placed,unplaced}
}
P.split=(item,parts)=>Array.from({length:parts},(_,i)=>({...item,key:item.key+'#'+(i+1),minutes:Math.max(25,Math.ceil(item.minutes/parts/5)*5),part:i+1}))
const free=(date,start,end)=>P.gaps(date,{min:5}).some(g=>g.start<=start&&g.end>=end)
P.replacement=(date,blockId)=>{
 const b=P.block(date,blockId);if(!b||!studies({...b,state:'on',cancelled:false}))return null
 const item={key:'replace:'+date+':'+blockId,kind:'subject',subjectId:b.subjectId,minutes:b.end-b.start,tier:5,order:[],reason:'Replaces '+(b.title||b.activity)+' on '+S.ui.date(date)}
 return P.propose({items:[item],from:date,to:S.parseDay(date)&&add(S.week(day(date)).to,0)}).placed[0]||null
}

// ---------- Writes ----------

const editDates=fn=>{const all=structuredClone(S.read(DATES,{days:{}}));all.days??={};fn(all.days);for(const[k,v]of Object.entries(all.days)){for(const f of Object.keys(v))if(!Object.keys(v[f]||{}).length)delete v[f];if(!Object.keys(v).length)delete all.days[k]}S.write(DATES,all)}
const redraw=()=>{for(const fn of ['renderSchedule','updateScheduleStats'])try{window[fn]?.()}catch{}}
const typeOf=kind=>kind==='revision'?'study':['class','study','break','buffer'].includes(kind)?kind:'other'
const clean=block=>{
 const{origin,start,end,state,cancelled,suspended,suspendedBy,clashes,patternTime,skipReason,buffer,date,outcome,...b}=block
 const kind=b.kind||kindOf(b.type)
 return{...b,id:b.id||S.uid('bk-'),kind,type:b.type&&kindOf(b.type)===kind?b.type:typeOf(kind),activity:b.activity||(b.subjectId?codeFor(b.subjectId):b.title||''),source:b.source||'student'}
}
P.problem=block=>{const t=times(block.time);return t.start==null?'Enter a start time':String(block.time).includes('-')&&t.end==null?'Enter an end time':''}
const allSlotNos=()=>names.flatMap((_,w)=>weekly(w).map(x=>x.slot.slotNo||slotNo(w,x.index)))
P.saveBlock=(target,block,options)=>{
 const problem=P.problem(block);if(problem)return{ok:false,problem}
 const next=clean(block)
 return{...S.undo.run((next.title||next.activity||'Block')+' saved',()=>{
  if(target.date){editDates(days=>{const d=days[target.date]??={},list=d.blocks||[];d.blocks=list.some(b=>b.id===next.id)?list.map(b=>b.id===next.id?next:b):[...list,next]});redraw();return next}
  // Class numbers are fixed before the order changes, so attendance marks keep their class.
  for(let w=0;w<7;w++)for(const x of weekly(w))if(x.slot.type==='class')x.slot.slotNo??=slotNo(w,x.index)
  if(next.kind==='class')next.slotNo??=Math.max(9999,...allSlotNos())+1
  editWeek(target.weekday,list=>[...list.filter(b=>b.id!==next.id),next])
  return next
 },options),block:next}
}
function editWeek(weekday,fn){
 const name=names[weekday];scheduleData[name]??={slots:[]}
 const old=scheduleData[name].slots,next=fn(old).sort((a,b)=>(times(a.time).start??0)-(times(b.time).start??0))
 // Undated legacy changes are stored by position and follow their block.
 for(const map of [skippedSlots,adjustments,bufferChoices]){
  const kept=next.map(b=>{const i=old.findIndex(x=>x.id===b.id);return i<0?undefined:map[name+'-'+i]})
  for(const k of Object.keys(map))if(k.startsWith(name+'-'))delete map[k]
  kept.forEach((v,i)=>{if(v!==undefined)map[name+'-'+i]=v})
 }
 scheduleData[name].slots=next
 saveScheduleState();redraw()
}
P.editWeek=editWeek
const blockName=ref=>{const b=ref.date?P.block(ref.date,ref.id):weekly(ref.weekday).find(x=>x.slot.id===ref.id)?.slot;return b?(b.title||b.activity||'Block')+(b.time?' '+b.time:''):'Block'}
P.removeBlock=(ref,options)=>S.undo.run(blockName(ref)+' removed from '+(ref.date?S.ui.date(ref.date):'every '+names[ref.weekday].replace(/^./,c=>c.toUpperCase())),()=>{
 if(ref.date)editDates(days=>{const d=days[ref.date];if(d?.blocks)d.blocks=d.blocks.filter(b=>b.id!==ref.id)})
 else editWeek(ref.weekday,list=>list.filter(b=>b.id!==ref.id))
 redraw()
},options)
// Pass null for a field to clear that change.
P.change=(date,blockId,{skip,shift,buffer,outcome},options)=>{
 const b=P.block(date,blockId),to=shift&&times(shift),label=(b?.title||b?.activity||'Block')+' '+(skip?skip==='cancelled'?'cancelled':'skipped':shift?to.start===b?.start&&to.end!=null?'now ends '+clock(to.end):'moved to '+clock(to.start):skip===null?'restored':'updated')
 return S.undo.run(label+' on '+S.ui.date(date),()=>{
  editDates(days=>{
   const d=days[date]??={},set=(name,value)=>{d[name]={...d[name]};if(value===null)delete d[name][blockId];else d[name][blockId]=value}
   if(skip!==undefined)set('skips',skip&&{reason:skip==='cancelled'?'cancelled':'skip',at:Date.now()})
   if(shift!==undefined)set('shifts',shift&&{time:shift,at:Date.now()})
   if(buffer!==undefined)set('buffers',buffer)
   if(outcome!==undefined){
    const was=d.outcomes?.[blockId]
    set('outcomes',outcome===null?null:{followed:outcome,at:Date.now(),corrections:[...(was?.corrections||[]),...(was&&was.followed!==outcome?[{at:Date.now(),was:was.followed}]:[])]})
   }
  })
  redraw()
 },options)
}
P.outcome=(date,blockId)=>{
 const b=P.block(date,blockId);if(!b||b.end==null)return{followed:null,source:null}
 const base=day(date).getTime(),from=base+b.start*6e4,to=base+b.end*6e4
 const hit=S.sessions.list({from:add(date,-1),to:add(date,1)}).some(s=>s.blockId===blockId&&(localDate(new Date(s.start))===date||S.sessions.day(s)===date)||
  s.subjectId===b.subjectId&&Math.min(to,S.sessions.end(s))-Math.max(from,s.start)>=(to-from)/2)
 if(hit)return{followed:true,source:'session'}
 const tap=changes()[date]?.outcomes?.[blockId]
 return tap?{followed:tap.followed,source:'tap'}:{followed:null,source:null}
}
P.accept=(proposals,/** @type {any} */{label,extra}={})=>{
 const taken=proposals.filter(p=>!free(p.date,p.start,p.end)),good=proposals.filter(p=>!taken.includes(p)),made=[]
 if(!good.length)return{ok:false,problem:'This time is taken now',taken,blocks:[]}
 const result=S.undo.run(label||S.ui.plural(good.length,'block')+' planned',()=>{
  extra?.(good)
  editDates(days=>{for(const p of good){
   const kind=p.item.kind==='subject'||p.item.kind==='task'||p.item.kind==='topic'?'study':'revision'
   const block=clean({id:S.uid('bk-'),kind,time:clock(p.start)+'-'+clock(p.end),subjectId:p.item.subjectId,activity:codeFor(p.item.subjectId),title:p.item.title,source:'auto',reason:p.reason,locked:false,adjustable:true,skippable:true})
   ;(days[p.date]??={}).blocks=[...(days[p.date].blocks||[]),block]
   made.push({proposal:p,date:p.date,id:block.id})
  }})
  for(const m of made){
   const{item}=m.proposal
   const[kind,...id]=item.key.split('#')[0].split(':')
   if(['task','topic','exam'].includes(kind))S.links.add(kind+'-block',{kind,id:id.join(':'),...(item.kind!==kind&&{part:item.kind})},{kind:'block',id:m.date+'~'+m.id})
  }
  redraw()
 })
 return{...result,taken,blocks:made}
}

// ---------- Targets and pace ----------

const weekStart=date=>S.week(day(date)).from
/** @type {any} */
const T=S.targets={
 isRest:date=>S.isRest(day(date).getDay()),
 day:date=>T.isRest(date)?0:getTodayGoal(undefined,day(date).getDay()),
 week(date,subjectId){
  const week=S.read(WEEK,{})[weekStart(date)]||{}
  if(subjectId){
   const base=+S.subjects.get(subjectId)?.weeklyHours||0
   return week[subjectId]==null?{hours:base,base,source:'sum'}:{hours:week[subjectId],base,source:'this-week'}
  }
  const base=S.subjects.list().reduce((n,x)=>n+(+x.weeklyHours||0),0)
  if(settings.weeklyTargetMode==='override')return{hours:+settings.weeklyGoal||0,base,source:'override'}
  const hours=S.subjects.list().reduce((n,x)=>n+(week[x.id]??(+x.weeklyHours||0)),0)
  return{hours,base,source:Object.keys(week).length?'this-week':'sum'}
 },
 pace(date=localDate(),subjectId){
  const w=S.week(day(date)),target=T.week(date,subjectId).hours*3600
  const doneSec=S.sessions.total({from:w.from,to:date<w.to?date:w.to,...(subjectId&&{subjectId})})
  const goals=range(w.from,w.to).map(k=>[k,T.day(k)]),all=goals.reduce((n,[,h])=>n+h,0)
  const share=test=>all?goals.filter(([k])=>test(k)).reduce((n,[,h])=>n+h,0)/all:0
  const expectedSec=Math.round(target*share(k=>k<date)),dueTonightSec=Math.round(target*share(k=>k===date))
  const gapSec=expectedSec-doneSec
  // An archived subject keeps its hours and asks for no more.
  if(subjectId&&S.subjects.get(subjectId)?.archived)return{doneSec,expectedSec,targetSec:target,gapSec:0,dueTonightSec:0,status:'none'}
  return{doneSec,expectedSec,targetSec:target,gapSec,dueTonightSec,status:!target?'none':doneSec>=target?'done':gapSec>=1800?'behind':gapSec<=-1800?'ahead':'on'}
 },
 setWeek:(start,subjectId,hours)=>S.undo.run(codeFor(subjectId)+' target changed for this week',()=>{const all=structuredClone(S.read(WEEK,{}));(all[start]??={})[subjectId]=Math.max(0,+hours);S.write(WEEK,all)}),
 clearWeek:(start,subjectId)=>S.undo.run(codeFor(subjectId)+' target restored',()=>{const all=structuredClone(S.read(WEEK,{}));if(all[start]){delete all[start][subjectId];if(!Object.keys(all[start]).length)delete all[start]}S.write(WEEK,all)}),
 suggest(start){
  const rules={examAhead:true,steadyGap:true,...settings.smartRules},out=[],half=n=>Math.round(n*2)/2,today=localDate()
  for(const x of S.subjects.list()){
   const key='target:'+x.id+':'+start,base=+x.weeklyHours||0
   if(!base||S.links.dismissed(key)||S.read(WEEK,{})[start]?.[x.id]!=null)continue
   const exam=upcoming().find(e=>examSubject(e)===x.id&&between(today,e.date)<=14)
   if(rules.examAhead&&exam&&start<=exam.date){out.push({key,subjectId:x.id,from:base,to:Math.max(base+.5,half(base*1.2)),rule:'exam',data:{examId:exam.id,date:exam.date},gap:base*.2});continue}
   if(!rules.steadyGap)continue
   const weeks=[1,2,3].map(n=>{const from=add(start,-7*n);return S.sessions.total({subjectId:x.id,from,to:add(from,6)})/3600})
   const first=S.sessions.list().at(-1);if(!first||S.sessions.day(first)>add(start,-21))continue
   const low=weeks.every(h=>h<base*.75),high=weeks.every(h=>h>base*1.25)
   if(!low&&!high)continue
   const mid=median(weeks),to=half(base+Math.sign(mid-base)*Math.max(.5,Math.min(base*.1,Math.abs(mid-base))))
   if(to>0&&to!==base)out.push({key,subjectId:x.id,from:base,to,rule:'steady',data:{weeks},gap:Math.abs(mid-base)})
  }
  return out.sort((a,b)=>b.gap-a.gap).slice(0,3)
 }
}

// ---------- Exams ----------

const examSubject=x=>x.subjectId||S.subjects.resolve(x.subject).id
const examTime=x=>x.date+'T'+(x.time||'23:59')
const upcoming=()=>exams.filter(x=>x.date&&!x.rating&&examTime(x)>=localDate()+'T'+clock(nowMin())).sort((a,b)=>examTime(a)<examTime(b)?-1:1)
P.exams=upcoming
const readiness=exam=>{
 const topics=exam.topics||[],open=topics.filter(t=>!t.done)
 if(!topics.length)return{label:'No topics',tone:'',text:'Add topics to check readiness',work:0,free:0,rank:2}
 const planned=todos.filter(t=>t.examPlanId===exam.id&&!t.completed&&!t.archived&&!t.notDone).length
 const past=exam.pastPaperDone?0:90,final=exam.revisionDone?0:45
 const work=open.reduce((n,t)=>n+P.topicMinutes(t),0)+past+final
 if(!P.hasTimetable())return{label:'Timetable not set',tone:'',text:'Add your timetable to check free time',work,free:0,rank:2,planned}
 const last=add(exam.date,-1),free=last>=localDate()?P.capacity(localDate(),last).minutes+scheduled(exam,last):0,h=S.ui.hours
 return free>=work*1.5?{label:'On track',tone:'good',text:h(work*60)+' left · '+h(free*60)+' free',work,free,rank:3,planned}:
  work<=free?{label:'Tight',tone:'warn',text:h(work*60)+' left · '+h(free*60)+' free',work,free,rank:1,planned}:
  {label:'Short',tone:'warn',text:h((work-free)*60)+' more work than free time',work,free,rank:0,planned}
}
P.readiness=exam=>memo?remember(memo.ready,exam,()=>readiness(exam)):readiness(exam)
// Blocks already placed for this exam are time set aside for its work.
const scheduled=(exam,last)=>{
 const refs=new Set([...(exam.topics||[]).map(t=>'topic:'+t.id),...todos.filter(t=>t.examPlanId===exam.id).map(t=>'task:'+t.id)])
 return range(localDate(),last).flatMap(d=>P.on(d).blocks).filter(b=>studies(b)&&(b.date>localDate()||b.start>=nowMin())&&S.links.for('block',b.date+'~'+b.id).some(l=>refs.has(l.other.kind+':'+l.other.id))).reduce((n,b)=>n+b.end-b.start,0)
}

// ---------- Task order ----------

S.taskWeights={due:50,later:45,priority:20,exam:15,behind:10,age:5}
const openTasks=()=>todos.filter(t=>!t.completed&&!t.archived)
// The earlier task that still has to be finished. A done, dropped, archived or removed one holds nothing up.
P.waitsFor=task=>{
 const on=[].concat(task?.dependsOn??task?.dependencies??[]).filter(id=>id!=null&&id!=='').map(String)
 return on.length?todos.find(t=>on.includes(String(t.id))&&!t.completed&&!t.archived&&!t.notDone)||null:null
}
const dueAt=t=>t.dueDate?t.dueDate+'T'+(t.dueTime||'23:59'):''
S.taskOrder=scoped((/** @type {any} */{filter}={})=>{
 const weights={...S.taskWeights,...S.read('study_task_prefs_v1',{}).weights},hidden=new Set(today().notNow.map(x=>x.id))
 const now=localDate(),near=upcoming(),freeTo=new Map(),paces=new Map()
 const isBlocked=t=>!!P.waitsFor(t)
 const free=date=>{if(!freeTo.has(date))freeTo.set(date,P.capacity(now,date).minutes);return freeTo.get(date)}
 const spans=new Map(),span=date=>{if(!spans.has(date))spans.set(date,between(now,date));return spans.get(date)}
 const paceOf=id=>{if(!paces.has(id))paces.set(id,T.pace(now,id));return paces.get(id)}
 /** @type {any[]} */
 const rows=openTasks().filter(t=>!filter||filter(t)).map(task=>{
  const factors=[],put=(name,points,max,text,open)=>{if(points>0)factors.push({name,points:Math.round(points*10)/10,max,text,...(open&&{open})})}
  const subjectId=task.subjectId||byCode(task.subject)?.id,left=P.left(task)
  const days=task.dueDate?span(task.dueDate):null
  if(days!=null&&days<=0)put('Due',weights.due,weights.due,days<0?'Overdue by '+S.ui.plural(-days,'day'):task.dueTime&&P.mins(task.dueTime)<nowMin()?'Overdue since '+task.dueTime:'Due today')
  else if(days!=null&&days<=60){const room=free(task.dueDate);put('Due later',(room?Math.min(1,left/room):1)*weights.later,weights.later,left+' min left, '+S.ui.hours(room*60)+' free before '+dueText(task.dueDate))}
  const p=String(task.priority||'').toLowerCase()
  put('Priority',{urgent:1,high:1,medium:.5}[p]*weights.priority||0,weights.priority,p&&p[0].toUpperCase()+p.slice(1)+' priority')
  const exam=near.find(x=>task.examPlanId===x.id)||near.find(x=>examSubject(x)&&examSubject(x)===subjectId),until=exam?span(exam.date):null
  if(until!=null&&until<=14)put('Exam',(15-until)/15*weights.exam,weights.exam,S.records.exam.title(exam)+' '+dueText(exam.date),'exam:'+exam.id)
  if(subjectId&&subjectId!=='s-other'){const g=paceOf(subjectId);if(g.status==='behind')put('Behind target',Math.min(1,g.gapSec/g.targetSec)*weights.behind,weights.behind,S.ui.hours(g.gapSec)+' behind this week')}
  const made=new Date(task.createdAt||(+task.id>1e12&&+task.id<8e12?+task.id:NaN)).getTime(),age=Number.isFinite(made)?Math.floor((Date.now()-made)/DAY):0
  put('Open a while',Math.min(weights.age,Math.floor(Math.max(0,age-7)/7)),weights.age,'Open for '+S.ui.plural(age,'day'))
  const pinned=!!task.pinned,tier=pinned||days!=null&&days<=0?2:until!=null&&until<=7?3:5
  const later=hidden.has('task:'+task.id),group=isBlocked(task)?'waiting':later?'later':!pinned&&(days==null&&!(until!=null&&until<=14)||days>14)?'later':'next'
  return{task,group,tier,pinned,...(later&&{notToday:true}),points:Math.round(factors.reduce((n,f)=>n+f.points,0)*10)/10,factors,exam:until!=null&&until<=7?exam:null}
 })
 const place=new Map(todos.map((t,i)=>[t.id,i])),rank={next:0,waiting:1,later:2}
 rows.sort((a,b)=>rank[a.group]-rank[b.group]||+b.pinned-+a.pinned||a.tier-b.tier||(a.tier===3&&examTime(a.exam)!==examTime(b.exam)?examTime(a.exam)<examTime(b.exam)?-1:1:0)||b.points-a.points||(dueAt(a.task)||'9').localeCompare(dueAt(b.task)||'9')||
  ({urgent:0,high:1,medium:2}[a.task.priority]??3)-({urgent:0,high:1,medium:2}[b.task.priority]??3)||place.get(a.task.id)-place.get(b.task.id))
 // A hand-placed task keeps its position and joins the tier around it.
 for(const row of rows.filter(r=>r.task.rankPin!=null&&r.group==='next').sort((a,b)=>a.task.rankPin-b.task.rankPin)){
  rows.splice(rows.indexOf(row),1)
  const at=Math.min(Math.max(0,row.task.rankPin),rows.filter(r=>r.group==='next').length)
  rows.splice(at,0,row);row.placed=true
  row.tier=at?rows[at-1].tier:2
 }
 return rows
})

// ---------- What to do next ----------

const today=()=>{const t=S.read(TODAY,null);return t?.date===localDate()?{pick:null,notNow:[],pins:[],...t}:{date:localDate(),pick:null,notNow:[],pins:[]}}
const setToday=(label,fn,options)=>S.undo.run(label,()=>{const t=structuredClone(today());fn(t);S.write(TODAY,t)},options)
const refOf=key=>{const[kind,...id]=key.split(':');return{id:key,kind,ref:id.join(':')}}
S.today={
 get:today,
 pick:key=>setToday('Picked for today',t=>{const r=key&&refOf(key);t.pick=r?{kind:r.kind,id:r.ref}:null},{toast:false}),
 notNow:key=>setToday('Hidden for today',t=>{t.notNow=[...t.notNow.filter(x=>x.id!==key),refOf(key)];if(t.pick&&t.pick.kind+':'+t.pick.id===key)t.pick=null}),
 pin:(key,index=0)=>setToday('Order changed for today',t=>{t.pins=t.pins.filter(x=>x.id!==key);t.pins.splice(index,0,refOf(key))}),
 unpin:key=>setToday('Order restored',t=>{t.pins=t.pins.filter(x=>x.id!==key)})
}
const pace=(date,subjectId)=>memo?remember(memo.pace,date+'|'+subjectId,()=>T.pace(date,subjectId)):T.pace(date,subjectId)
const focusMin=()=>Math.round((LOBDELL_STEPS?.[1]?.duration||1800)/60)
const unmarked=(b,date)=>!(attendanceState.dayLog?.[date]?.classes||[]).some(r=>r.blockId===b.id||r.slot===b.slotNo)
P.unmarkedClasses=(date=localDate())=>{
 const now=nowMin(),done=attendanceState.dayLog?.[date]
 // A course takes part once it is linked to Schedule. Records from before that choice existed count as linked.
 const linked=s=>s.scheduleLink?s.scheduleLink==='on':!attendanceState.scheduleLinkV
 return P.classesOn(date).filter(b=>b.state!=='skipped'&&!b.cancelled&&(date<localDate()||b.start==null||b.start<=now)&&(!done||unmarked(b,date))&&attendanceState.subjects?.some(s=>s.id===b.courseId||linked(s)&&S.subjects.resolve(String(s.name).split(':')[0]).id===b.subjectId))
}
S.recommend=scoped((/** @type {any} */{limit=5,for:where='today',origin,now=new Date()}={})=>{
 const date=localDate(now),state=today(),on={now:true,due:true,exam:true,cards:true,pace:true,...settings.todayTiers}
 const hidden=new Set(state.notNow.map(x=>x.id)),failed=[],more={},next=P.next(now),room=next?next.start-nowMin(now):Infinity
 const near=upcoming(),order=S.taskOrder()
 /** @type {any[]} */
 const rows=[]
 const safe=(name,fn)=>{try{fn()}catch(error){console.warn('[Study] '+name+' left out',error);failed.push(name)}}
 const length=n=>room>=10&&n>room?{minutes:Math.floor(room/5)*5||room,fitted:next}:{minutes:n}
 const context=subjectId=>{
  if(!subjectId||subjectId==='s-other')return[]
  const out=[],exam=near.find(x=>examSubject(x)===subjectId),g=pace(date,subjectId),dl=(window.v7?.deadlines||[]).filter(d=>d.date>=date&&S.subjects.resolve(d.subject).id===subjectId).sort((a,b)=>a.date<b.date?-1:1)[0]
  if(exam&&between(date,exam.date)<=21)out.push({text:(exam.name||'Exam')+' '+dueText(exam.date),open:'exam:'+exam.id})
  if(dl&&between(date,dl.date)<=21)out.push({text:dl.label+' '+dueText(dl.date),open:'deadline:'+dl.id})
  if(g.status==='behind')out.push({text:S.ui.hours(g.gapSec)+' behind this week',open:'subject:'+subjectId})
  return out
 }
 const taskRow=(r,tier)=>{
  const t=r.task,subjectId=t.subjectId||byCode(t.subject)?.id,due=r.factors.find(f=>f.name==='Due'||f.name==='Due later')
  return{key:'task:'+t.id,kind:'task',id:t.id,tier,subjectId,title:t.task,...length(P.left(t)),verb:where==='focus'?'Start':'Done',
   reasons:[...(due?[{text:due.text,open:'task:'+t.id}]:r.pinned?[{text:'Pinned',open:'task:'+t.id}]:[]),...context(subjectId),...r.factors.filter(f=>f.name==='Open a while').map(f=>({text:f.text,open:'task:'+t.id}))],
   start:{subjectId,taskId:t.id,examId:t.examPlanId,minutes:length(P.left(t)).minutes}}
 }
 const topicRow=(exam,topic,tier)=>({key:topic?'topic:'+topic.id:'exam:'+exam.id,kind:topic?'topic':'exam',id:topic?topic.id:exam.id,tier,subjectId:examSubject(exam),title:topic?topic.name:'Revise for '+(exam.name||exam.subject),
  ...length(topic?P.topicMinutes(topic):45),verb:'Start',reasons:[{text:(exam.name||exam.subject)+' '+dueText(exam.date),open:'exam:'+exam.id},{text:P.readiness(exam).text,open:'exam:'+exam.id},...context(examSubject(exam)).slice(1)],
  start:{subjectId:examSubject(exam),examId:exam.id,...(topic&&{topicId:topic.id}),minutes:length(topic?P.topicMinutes(topic):45).minutes}})
 const subjectRow=(x,tier)=>({key:'subject:'+x.id,kind:'subject',id:x.id,tier,subjectId:x.id,title:x.code,...length(focusMin()),verb:'Start',reasons:context(x.id),start:{subjectId:x.id,minutes:length(focusMin()).minutes}})
 // An overnight block keeps the date it started on.
 const blockRow=b=>{const id=b.date+'~'+b.id,minutes=Math.max(5,b.end-nowMin(now)-(b.date<date?1440:0));return{key:'block:'+id,kind:'block',id,tier:1,subjectId:b.subjectId,title:b.title||b.activity,minutes,verb:'Start',
  reasons:[{text:'Planned until '+clock(b.end),open:'block:'+id},...context(b.subjectId)],start:{subjectId:b.subjectId,taskId:S.links.for('block',id,'task-block')[0]?.other.id,blockId:b.id,minutes}}}
 const tier=(n,name,list)=>{const open=list.filter(r=>!hidden.has(r.key)&&!rows.some(x=>x.key===r.key));rows.push(...open.slice(0,2));if(open.length>2)more[n]=open.length-2}
 const find=key=>{
  const{kind,ref}=refOf(key);if(hidden.has(key))return null
  if(kind==='task'){const r=order.find(x=>String(x.task.id)===ref);return r?taskRow(r,2):null}
  if(kind==='subject'){const x=S.subjects.get(ref);return x&&!x.archived?subjectRow(x,5):null}
  if(kind==='topic'){const e=near.find(x=>x.topics?.some(t=>String(t.id)===ref));const t=e?.topics.find(t=>String(t.id)===ref&&!t.done);return t?topicRow(e,t,3):null}
  if(kind==='exam'){const e=near.find(x=>String(x.id)===ref);return e?topicRow(e,null,3):null}
  if(kind==='block'){const[d,id]=ref.split('~'),b=(d===date||d===add(date,-1))&&P.block(d,id);return b&&occupies(b)&&b.end-(d<date?1440:0)>nowMin(now)?blockRow(b):null}
  return null
 }
 const first=[origin&&find(origin),state.pick&&find(state.pick.kind+':'+state.pick.id),...state.pins.map(p=>find(p.id))].filter(Boolean)
 for(const r of first)if(!rows.some(x=>x.key===r.key))rows.push({...r,pinned:true})
 if(on.now)safe('Schedule',()=>{
  const list=P.active(now).filter(b=>studies(b)).map(blockRow)
  if(where!=='focus')for(const c of P.unmarkedClasses(date))list.push(/** @type {any} */({key:'class:'+date+'~'+c.id,kind:'class',id:date+'~'+c.id,tier:1,subjectId:c.subjectId,title:c.title||c.activity,verb:'Check in',reasons:[{text:'Class'+(c.start==null?'':' at '+clock(c.start)),open:'feature:attendance'}]}))
  tier(1,'Now',list)
 })
 if(on.due)safe('Tasks',()=>{
  const open=order.filter(r=>r.group==='next'&&r.tier===2&&!hidden.has('task:'+r.task.id)&&!rows.some(x=>x.key==='task:'+r.task.id))
  rows.push(...open.slice(0,2).map(r=>taskRow(r,2)))
  if(open.length>2)more[2]=open.length-2
 })
 if(on.exam)safe('Exams',()=>tier(3,'Exam',near.filter(x=>between(date,x.date)<=7).sort((a,b)=>examTime(a)<examTime(b)?-1:examTime(a)>examTime(b)?1:P.readiness(a).rank-P.readiness(b).rank).map(exam=>{
  const plan=order.find(r=>r.group==='next'&&r.tier===3&&r.exam?.id===exam.id),conf={low:0,medium:1,high:2}
  const topic=(exam.topics||[]).filter(t=>!t.done).sort((a,b)=>(conf[a.confidence]??1)-(conf[b.confidence]??1))[0]
  return plan?taskRow(plan,3):topicRow(exam,topic,3)
 })))
 if(on.cards&&where!=='focus')safe('Flashcards',()=>{
  // A card without a date is new and due, as in Flashcards.
  const due=Object.values(window.v7?.srs||{}).flatMap(d=>Object.values(d)).filter((/** @type {any} */c)=>!c.suspended&&!(c.due>now.getTime())).length
  if(due)tier(4,'Cards',[{key:'cards:due',kind:'cards',id:'due',tier:4,title:S.ui.plural(due,'card')+' due',minutes:Math.max(1,Math.round(due*.25)),verb:'Review',reasons:[{text:'Due today',open:'feature:srs'}]}])
 })
 if(on.pace)safe('Targets',()=>tier(5,'Pace',S.subjects.list().filter(x=>pace(date,x.id).status==='behind'&&!rows.some(r=>r.subjectId===x.id)).sort((a,b)=>(window.v7Score?.(b.code)||0)-(window.v7Score?.(a.code)||0)).map(x=>subjectRow(x,5))))
 const out=rows.slice(0,limit)
 return Object.assign(out,{more,failed})
})

// ---------- Records and refresh ----------

S.records.block={label:'Block',feature:'schedule',list:()=>range(add(localDate(),-14),add(localDate(),28)).flatMap(d=>P.on(d).blocks.filter(b=>['weekly','dated'].includes(b.origin)).map(b=>({...b,blockId:b.id,id:d+'~'+b.id}))),
 title:x=>x.title||x.activity||'Block',subject:x=>x.activity,date:x=>x.date,detail:x=>S.ui.date(x.date)+' '+(x.time||''),search:false}
S.onRefresh([DATES,TERM,WEEK,TODAY,'study_links_v1'],()=>{redraw();try{v8Render()}catch{}})
})()
