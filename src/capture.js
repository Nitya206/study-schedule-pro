// One parser for every typed line. It reads text into chips and never saves by itself.
;(()=>{
const S=Study,P=S.planner,ui=S.ui
const DAYS=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'],MONTHS=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec']
const dayRe='(?:sun|mon|tue|wed|thu|fri|sat)(?:day|sday|nesday|rsday|urday|rs|r|s)?'
// Days in a list or a span: "mon, wed & fri", "tue/thu", "monday to friday".
const daySpan=dayRe+'(?:\\s*(?:-|–|to|through)\\s*'+dayRe+')?',dayList=daySpan+'(?:(?:\\s*,\\s*(?:(?:and|&)\\s+)?|\\s*[&/+]\\s*|\\s+and\\s+|\\s+)'+daySpan+')*'
const daysIn=text=>{
 const out=new Set()
 for(const m of text.toLowerCase().matchAll(new RegExp('('+dayRe+')(?:\\s*(?:-|–|to|through)\\s*('+dayRe+'))?','g'))){
  const from=dayOf(m[1]),to=m[2]?dayOf(m[2]):from
  for(let d=from;;d=(d+1)%7){out.add(d);if(d===to)break}
 }
 return[...out].sort()
}
const dayOf=w=>DAYS.findIndex(d=>d.startsWith(w.toLowerCase().slice(0,3)))
const dateLabel=k=>ui.date(k,{weekday:'short',day:'numeric',month:'short',...(k.slice(0,4)!==localDate().slice(0,4)&&{year:'numeric'})})
const length=m=>m%60||m<60?(m>=60?Math.floor(m/60)+' h ':'')+m%60+' min':m/60+' h'

// A line that logs time means the last such date, and any other line the next one.
function makeDate(d,m,y,past){
 const now=new Date();let year=y?+y+(y<100?2000:0):now.getFullYear(),date=new Date(year,m-1,d)
 if(date.getMonth()!==m-1||date.getDate()!==+d)return{bad:'That date does not exist'}
 if(!y&&!past&&localDate(date)<localDate()){date=new Date(++year,m-1,d)}
 // A date a few weeks ahead is a slip and stays in the future, so it is refused by name.
 if(!y&&past&&localDate(date)>localDate()){const last=new Date(year-1,m-1,d);if(Date.now()-last.getTime()<200*864e5)date=last}
 const key=localDate(date)
 return y&&key<localDate()?{key,past:true}:{key}
}
const toMin=(h,m,half)=>{h=+h;m=+(m||0);if(half){if(h<1||h>12)return null;h=h%12+(half[0].toLowerCase()==='p'?12:0)}return h<24&&m<60?h*60+m:null}

function read(text,/** @type {any} */{context='any',date,previousEnd}={}){
 const source=String(text??''),kept=[],chips=[]
 // Quoted words stay in the title and keep their place.
 let rest=source.replace(/"([^"]*)"/g,(all,q)=>{kept.push(q);return '\u0001'+(kept.length-1)+'\u0001'+' '.repeat(Math.max(0,all.length-3))})
 rest=rest.padEnd(source.length)
 const chip=(type,value,label,m,state='sure',extra={})=>{
  const at=m.index+(m[0].length-m[0].trimStart().length),end=m.index+m[0].trimEnd().length
  chips.push({type,value,text:label,from:at,to:end,state,...extra})
  rest=rest.slice(0,m.index)+' '.repeat(m[0].length)+rest.slice(m.index+m[0].length)
 }
 const take=(re,fn)=>{const m=re.exec(rest);if(m)return fn(m)}
 const today=localDate(),block=context==='block',log=context==='log'

 take(/(?:^|\s)!(low|medium|high|urgent)\b/i,m=>chip('priority',m[1].toLowerCase(),m[1][0].toUpperCase()+m[1].slice(1).toLowerCase(),m))
 if(block)take(/(?:^|\s)(\d{1,2}-\d{3}[a-z]?)(?=\s|$)/i,m=>chip('room',m[1],'Room '+m[1],m))

 // Repeats come before single days.
 take(new RegExp('(?:^|\\s)every\\s+(day|weekday|'+dayList+')(?=\\s|$)','i'),m=>{
  const w=m[1].toLowerCase(),days=w==='day'?[0,1,2,3,4,5,6]:w==='weekday'?[1,2,3,4,5]:daysIn(w)
  chip('repeat',{days},'Every '+(w==='day'?'day':w==='weekday'?'weekday':days.map(d=>DAYS[d].slice(0,3).replace(/^./,c=>c.toUpperCase())).join(', ')),m)
 })
 if(block&&!chips.some(c=>c.type==='repeat'))take(/(?:^|\s)(daily|weekdays|weekends)(?=\s|$)/i,m=>{const w=m[1].toLowerCase();chip('repeat',{days:w==='daily'?[0,1,2,3,4,5,6]:w==='weekdays'?[1,2,3,4,5]:[0,6]},w==='daily'?'Every day':w==='weekdays'?'Every weekday':'Sat, Sun',m)})
 if(block&&!chips.some(c=>c.type==='repeat'))take(new RegExp('(?:^|\\s)('+dayList+')(?=\\s|$)','i'),m=>{
  const days=daysIn(m[1])
  // One day is a date.
  if(days.length<2)return
  chip('repeat',{days},days.map(d=>DAYS[d].slice(0,3).replace(/^./,c=>c.toUpperCase())).join(', '),m)
 })

 const setDate=(m,r)=>{
  const state=r.bad||r.past&&context!=='log'?'unclear':'sure'
  chip('date',r.key||null,r.key?dateLabel(r.key):m[0].trim(),m,state,r.bad?{why:r.bad}:r.past&&context!=='log'?{why:'This date has passed'}:{})
 }
 const due='(?:^|\\s)(?:(?:due|on|by)\\s+)?'
 const has=type=>chips.some(c=>c.type===type)
 take(new RegExp(due+'(?:the\\s+)?day\\s+after\\s+(?:tomorrow|tmrw)(?=\\s|$)','i'),m=>setDate(m,{key:P.addDays(today,2)}))
 if(!has('date'))take(new RegExp(due+'(today|tonight|tomorrow|tmrw|yesterday)(?=\\s|$)','i'),m=>setDate(m,{key:P.addDays(today,{tomorrow:1,tmrw:1,yesterday:-1}[m[1].toLowerCase()]||0),past:m[1].toLowerCase()==='yesterday'}))
 if(!has('date'))take(new RegExp(due+'in\\s+(\\d{1,3})\\s+(day|week)s?(?=\\s|$)','i'),m=>setDate(m,{key:P.addDays(today,m[1]*(m[2].toLowerCase()==='week'?7:1))}))
 if(!has('date'))take(new RegExp(due+'(\\d{4})-(\\d{1,2})-(\\d{1,2})(?=\\s|$)','i'),m=>setDate(m,makeDate(m[3],m[2],m[1])))
 if(!has('date'))take(new RegExp(due+'(\\d{1,2})[/.](\\d{1,2})(?:[/.](\\d{4}|\\d{2}))?(?=\\s|$)','i'),m=>setDate(m,makeDate(m[1],m[2],m[3],log)))
 if(!has('date'))take(new RegExp(due+'(\\d{1,2})(?:st|nd|rd|th)?\\s+('+MONTHS.join('|')+')[a-z]*(?:\\s+(\\d{4}))?(?=\\s|$)','i'),m=>setDate(m,makeDate(m[1],MONTHS.indexOf(m[2].toLowerCase())+1,m[3],log)))
 if(!has('date'))take(new RegExp(due+'('+MONTHS.join('|')+')[a-z]*\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+(\\d{4}))?(?=\\s|$)','i'),m=>setDate(m,makeDate(m[2],MONTHS.indexOf(m[1].toLowerCase())+1,m[3],log)))
 if(!has('date'))take(new RegExp(due+(log?'(?:last\\s+)?':'')+'(next\\s+)?('+dayRe+')(?=\\s|$)','i'),m=>{
  const target=dayOf(m[2]),now=S.parseDay(today).getDay()
  if(m[1]){const monday=S.week(S.parseDay(today)).from;setDate(m,{key:P.addDays(monday,7+(target+6)%7)})}
  else if(log)setDate(m,{key:P.addDays(today,-((now-target+7)%7||(/\blast\b/i.test(m[0])?7:0)))})
  else setDate(m,{key:P.addDays(today,(target-now+7)%7)})
 })
 // "no date" is a choice of its own.
 if(!has('date'))take(/(?:^|\s)no\s+(?:due\s+)?date(?=\s|$)/i,m=>chip('date','',"No date",m))
 // A lone due word with an unreadable date is a mistake worth showing.
 if(!has('date'))take(/(?:^|\s)due\s+(\S+)/i,m=>chip('date',null,m[1],m,'unclear',{why:'Try today, fri, friday or 25/12'}))

 const range=/(?:^|\s)(\d{1,2})(?::(\d{2}))?\s*([ap]m)?\s*(?:-|–|to)\s*(\d{1,2})(?::(\d{2}))?\s*([ap]m)?(?=\s|$)/i
 take(range,m=>{
  // An am or pm on the end says which half the start is in, so 11-1am starts at 23:00.
  const h=+m[1],half=m[3]||(!m[6]||h>12?'':h===12?/a/i.test(m[6])?'am':'':h<=+m[4]%12?m[6]:/a/i.test(m[6])?'pm':'')
  let a=toMin(m[1],m[2],half),b=toMin(m[4],m[5],m[6]),state='sure'
  if(a==null||b==null||!(block||m[2]||m[3]||m[5]||m[6]))return
  if(!m[3]&&!m[6]){
   // Bare hours before 07:00 mean the afternoon. A leading zero keeps the night hour.
   const bare=m[1][0]!=='0'
   if(bare&&b<=720&&(a>=60&&a<420||a<480&&(previousEnd??0)>a&&previousEnd<=a+720)){a+=720;if(b+720>a)b+=720;state='assumed'}
   else if(bare&&a<780&&b<a&&b>=60&&m[4][0]!=='0'){b+=720;state='assumed'}
  }
  // "2pm-4" and "14:00-4" end at the first 4 o'clock after the start.
  if(!m[6]&&m[4][0]!=='0'&&+m[4]<=12&&(m[3]||h>12)){const len=e=>(e-a+1440)%1440||1440;if(len(b+720)<len(b))b=(b+720)%1440}
  chip('time',{start:P.clock(a),end:P.clock(b)},P.clock(a)+' to '+P.clock(b),m,state,state==='assumed'?{why:'Read as afternoon. Type 02:00 for a night hour.'}:{})
 })
 if(!has('time'))take(/(?:^|\s)(?:at\s+)?(?:(\d{1,2})(?::(\d{2}))?\s*([ap]m)|(\d{1,2}):(\d{2}))(?=\s|$)/i,m=>{
  const t=m[3]?toMin(m[1],m[2],m[3]):toMin(m[4],m[5]);if(t!=null)chip('time',{start:P.clock(t)},P.clock(t),m)
 })
 const addLength=(m,n)=>chip('length',n,length(n),m,n>0&&n<=1440?'sure':'unclear',n>0&&n<=1440?{}:{why:'Use up to 24 hours'})
 take(/(?:^|\s)(\d+(?:\.\d+)?)\s*h(?:(?:ou)?rs?)?(?:\s*(\d{1,2})\s*m?(?:in(?:ute)?s?)?)?(?=\s|$)/i,m=>addLength(m,Math.round(m[1]*60)+ +(m[2]||0)))
 if(!has('length'))take(/(?:^|\s)(\d{1,4})\s*m(?:in(?:ute)?s?)?(?=\s|$)/i,m=>addLength(m,+m[1]))

 if(['block','exam','course','any'].includes(context)){
  const types=block?{class:'class',lecture:'L',lab:'P',practical:'P',tutorial:'T',study:'study',revision:'revision',break:'break'}:context==='exam'?{mte:'mte',midterm:'mte','mid term':'mte',ete:'ete',endterm:'ete','end term':'ete'}:{}
  for(const[w,v]of Object.entries(types))if(!has('type'))take(new RegExp('(?:^|\\s)'+w+'(?=\\s|$)','i'),m=>chip('type',v,w.length===3?w.toUpperCase():w[0].toUpperCase()+w.slice(1),m))
  if(context==='exam'&&!has('type'))take(/(?:^|\s)(ca\s?\d?)(?=\s|$)/i,m=>chip('type',m[1].replace(/\s/,'').toLowerCase(),m[1].toUpperCase(),m))
 }

 // The subject is the longest known name, alias or code in the text.
 const lower=rest.toLowerCase(),names=S.subjects.list().flatMap(x=>[x.code,x.name,...(x.aliases||[])].filter(Boolean).map(n=>({x,n:String(n)}))).sort((a,b)=>b.n.length-a.n.length)
 const edge=c=>!c||/[\s:,|]/.test(c)
 for(const{x,n}of names){
  const i=lower.indexOf(n.toLowerCase())
  if(i<0||!edge(lower[i-1])||!edge(lower[i+n.length]))continue
  chip('subject',x.id,x.code,Object.assign([rest.slice(i,i+n.length)],{index:i}));break
 }
 // "study 205" and "revise 205" name the subject by its number.
 if(!has('subject'))take(/^\s*(?:start|focus|study|revise|practi[cs]e|finish)\s+(\d{3})(?=[\s:,|]|$)/i,m=>{
  const hits=S.subjects.list().filter(x=>x.code.replace(/\s/g,'').endsWith(m[1]))
  if(hits.length===1)chip('subject',hits[0].id,hits[0].code,Object.assign([m[1]],{index:m[0].length-m[1].length}))
 })
 if(!has('subject'))for(const m of rest.matchAll(/(?:^|\s)([a-z]{0,6}\s?\d{3}|[a-z]{2,6})(?=[\s:,|]|$)/gi)){
  const word=m[1].trim(),t=word.toLowerCase().replace(/\s/g,''),all=S.subjects.list()
  const hits=all.filter(x=>{const c=x.code.toLowerCase().replace(/\s/g,'');return/^\d+$/.test(t)?c.endsWith(t):c===t||/^[a-z]+$/.test(t)&&t.length>=3&&c.replace(/\d.*$/,'')===t})
  const near=!hits.length&&/\d/.test(t)&&S.subjects.resolve(word)
  const first=!rest.slice(0,m.index).trim()||rest[m.index+m[0].length]===':'
  if(hits.length===1&&(/\d/.test(t)||first)){chip('subject',hits[0].id,hits[0].code,m);break}
  if(hits.length>1&&(/\d/.test(t)||first)){chip('subject',null,word,m,'unclear',{why:'Several subjects match',options:hits.map(x=>x.id)});break}
  if(near&&near.id){chip('subject',near.id,near.subject.code,m,'unclear',{why:'Did you mean '+near.subject.code+'?',options:[near.id]});break}
 }
 let title=rest.replace(/\u0001(\d+)\u0001/g,(_,i)=>kept[i]).replace(/\s+/g,' ').replace(/^[\s:,]+|[\s:,]+$/g,'')
 const offer=!has('priority')&&/\b(high|urgent)\b/i.exec(rest),offered=offer&&new RegExp('\\b'+offer[1]+'\\b').exec(source.replace(/"[^"]*"/g,q=>' '.repeat(q.length)))
 if(date&&!has('date')&&!has('repeat'))chips.push({type:'date',value:date,text:dateLabel(date),from:-1,to:-1,state:'assumed'})
 chips.sort((a,b)=>a.from-b.from)
 return{text:source,title,chips,...(offer&&{offer:{type:'priority',value:offer[1].toLowerCase(),...(offered&&{from:offered.index,to:offered.index+offer[1].length}),text:offer[1][0].toUpperCase()+offer[1].slice(1).toLowerCase()+' priority?'}})}
}
// The timer runs up to 180 minutes. Time that already passed can be logged up to a day.
const LONG='A timer runs 1 to 180 minutes. To record past time, type log and the length'
const value=(r,type)=>r.chips.find(c=>c.type===type&&c.state!=='unclear')?.value
// A subject code has its digits right behind the letters, or stands in capitals. "read 30" and "unit 12" are words.
const CODE='(?:[a-zA-Z]{2,6}\\d{2,4}[a-zA-Z]?|[A-Z]{2,6}\\s\\d{3,4}[A-Z]?)'
const unclear=r=>r.chips.find(c=>c.state==='unclear')
const finish=(kind,r,extra={})=>{
 const bad=unclear(r),out={kind,...r,first:false,...extra}
 if(!out.problem&&bad)out.problem=bad.why||'Check '+bad.text
 return out
}

const C=S.capture={
 value,
 // The first reading is what Enter does. Its order depends only on the text.
 read(text,options={}){
  const raw=String(text??'').trim(),context=options.context||'any';if(!raw)return[]
  const out=[],put=r=>{if(r&&!out.some(x=>x.kind===r.kind))out.push(r)}
  if(context==='any'||context==='card'){
   const card=/^card\s+(.+?)\s*\|\s*(.*?)\s*\|\s*(.+)$/is.exec(raw)||context==='card'&&/^()(.+?)\s*(?:\||::|\t)\s*(.+)$/s.exec(raw)
   if(card){
    const r=read(card[1])
    if(!value(r,'subject')&&/^other$/i.test(card[1].trim()))r.chips.push({type:'subject',value:'s-other',text:'Other',from:0,to:card[1].length,state:'sure'})
    put(finish('card',{...r,title:card[2],front:card[2],back:card[3]},{...(card[1]&&!value(r,'subject')&&{missing:'unknown-subject',unknown:card[1]}),problem:!card[2]?'Add a question':card[1]&&!value(r,'subject')?'No subject called '+card[1]:''}))
   }
   else if(/^card\b/i.test(raw)){
    // The first missing part is the one to ask for.
    const at=raw.slice(4).split('|').map(x=>x.trim()),r=read(at[0]),known=value(r,'subject')||/^other$/i.test(at[0])
    put(finish('card',{...r,title:at[1]||'',front:at[1]||'',back:at[2]||''},{missing:!at[0]?'subject':!known?'unknown-subject':!at[1]?'question':'answer',...(at[0]&&!known&&{unknown:at[0]}),
     problem:!at[0]?'Add a subject, then | question | answer':!known?'No subject called '+at[0]:!at[1]?'Add a question after |':'Add an answer after |'}))
   }
  }
  if(context==='any'||context==='log'){
   const m=/^log(?:ged)?\s+/i.exec(raw)
   if(m||context==='log'){
    const r=read(m?raw.slice(m[0].length):raw,{...options,context:'log'}),mins=value(r,'length'),d=value(r,'date'),t=value(r,'time')
    const start=t&&S.parseDay(d||localDate()).getTime()+P.mins(t.start)*6e4,span=t?.end?((P.mins(t.end)-P.mins(t.start)+1440)%1440):mins
    const lead=!value(r,'subject')&&!unclear(r)&&new RegExp('^('+CODE+')(?=\\s|$)').exec(r.title),long=/\b(\d+(?:\.\d+)?)\s*(h|m)/i.exec(raw)
    put(finish('log',r,{minutes:span,...(lead&&{missing:'unknown-subject',unknown:lead[1]}),problem:lead?'No subject called '+lead[1]:!span?long&&+long[1]*(long[2].toLowerCase()==='h'?60:1)>1440?'A session can be up to 24 hours':'Add a length, such as 40m':(d||'')>localDate()||start&&start+span*6e4>Date.now()+6e4?'A session cannot be in the future':''}))
   }
  }
  if(out.length){out[0].first=true;return out}
  if(['block','exam'].includes(context)){
   const r=read(raw,options),t=value(r,'time')
   const problem=context==='block'?!t?.end&&!value(r,'length')?'Add a time, such as 9-10':'':!value(r,'subject')&&!r.title?'Add a subject':!value(r,'date')?'Add a date':''
   return[finish(context,r,{problem,first:true})]
  }
  const task=/^((?:todo|task):\s*|todo\s+)/i.exec(raw),r=read(task?raw.slice(task[0].length):raw,options),subject=value(r,'subject'),mins=value(r,'length')
  const kinds=new Set(r.chips.map(c=>c.type)),rich=['date','repeat','priority','time'].some(k=>kinds.has(k))
  const add=finish('task',r,{problem:!r.title?'Add a task name':/^(?:todo:|task:)?\s*note:$/i.test(raw)?'Add the text of the note':''})
  if(context==='task'||task){add.first=true;return[add]}
  // A start or focus word asks for a session, also when the subject is not known.
  const go=/^(start|focus|study)\s+(\S.*)$/i.exec(raw)
  const bare=/^(?:start|focus)\s+(\d{1,4})\s*(?:m|min|mins|minutes)?$/i.exec(raw)
  // "start 205" names the subject when no session is that long.
  const coded=bare&&+bare[1]>180&&value(read(bare[1]),'subject')
  if(bare&&!coded)put(finish('start',{...read(''),title:''},{minutes:+bare[1],problem:+bare[1]>0&&+bare[1]<=180?'':LONG}))
  if(go&&(!bare||coded)){
   // The length is said with a unit, or as a bare number at the end. A day or a time makes the line a task.
   const s=read(go[2]),said=/^(.*?)\s*(?:\bfor)?\s*(?:\b(\d{1,4}))?$/i.exec(s.title),rest=said?said[1]:s.title,known=value(s,'subject'),planned=['date','repeat','priority','time'].some(k=>s.chips.some(c=>c.type===k))
   const length=s.chips.some(c=>c.type==='length')?/** @type {any} */(s.chips.find(c=>c.type==='length')).value:null
   // "CSE 205" has its number as part of the code.
   const whole=new RegExp('^'+CODE+'$').test(s.title),unknown=whole?s.title:new RegExp('^'+CODE+'$').test(rest)||go[1].toLowerCase()!=='study'&&/^[A-Z]{3,6}$/.test(rest)&&(length!=null||said?.[2])?rest:''
   const n=length??(said?.[2]&&!(whole&&!known)?+said[2]:null)
   const vague=!known&&s.chips.some(c=>c.type==='subject')
   if(!planned&&vague&&!rest)put(finish('start',{...s,title:''},{minutes:n}))
   if(!planned&&(known&&!rest||!known&&!vague&&unknown))
    put(finish('start',{...s,title:''},{minutes:n,...(!known&&{missing:'unknown-subject',unknown}),problem:!known?'No subject called '+unknown:n!=null&&!(n>0&&n<=180)?LONG:''}))
  }
  const number=/^(.+?)\s+(\d{1,4})$/.exec(raw),quick=number&&value(read(number[1]),'subject')&&!read(number[1]).title
  if(subject&&!rich&&!r.title&&(mins||kinds.size===1)||quick){
   const s=quick?read(number[1]):r
   put(finish('start',s,{minutes:quick?+number[2]:mins||null,problem:(quick?+number[2]>0&&+number[2]<=180:!mins||mins<=180)?'':LONG}))
  }
  put(add);out[0].first=true
  return out
 },
 lines(text,options={}){
  let previousEnd=0,previousDay
  return String(text??'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean).map(line=>{
   const day=options.context==='block'?JSON.stringify(value(C.read(line,options)[0]||{chips:[]},'repeat')??value(C.read(line,options)[0]||{chips:[]},'date')):0
   if(day!==previousDay)previousEnd=0
   const readings=C.read(line,{...options,previousEnd}),t=readings[0]&&value(readings[0],'time')
   previousDay=day;if(t?.end)previousEnd=P.mins(t.end)
   return{line,readings,...(readings[0]?.problem&&{problem:readings[0].problem})}
  })
 },
 // The nearest repeat that sibling apps understand.
 legacyRepeat:days=>!days?.length?null:days.length===7?'daily':days.length===5&&days.every(d=>d>0&&d<6)?'weekdays':'weekly',
 // Exam forms belong to Exams, which replaces this entry with its own.
 savers:{},
 commit(r,extra={}){
  if(r.problem)return{ok:false,problem:r.problem}
  const id=value(r,'subject'),code=S.subjects.get(id)?.code||'Other'
  if(C.savers[r.kind])return C.savers[r.kind](r,extra)
  if(r.kind==='start'){
   /** @type {any} */
   const out=window.v8StartSession(code,r.minutes||null,true)
   return out?.ok===false?{ok:false,problem:out.problem||'The timer did not start'}:{ok:true,result:{kind:'start',ids:[]}}
  }
  if(r.kind==='log'){
   const d=value(r,'date')||localDate(),t=value(r,'time'),sec=r.minutes*60
   const start=t?S.parseDay(d).getTime()+P.mins(t.start)*6e4:d===localDate()?Date.now()-sec*1000:S.parseDay(d).getTime()+12*36e5
   /** @type {any} */
   let row
   const u=S.undo.run(length(r.minutes)+' logged for '+code,()=>{row=S.sessions.add({subject:code,durationSec:sec,start,source:'log',note:r.title||undefined})})
   return{...u,result:{kind:'session',ids:[row.id]}}
  }
  if(r.kind==='card'){
   const had=new Set(Object.keys(window.v7.srs[code]||{}))
   const u=S.undo.run('Card added to '+code+': '+r.front,()=>{S.quietly(()=>window.createSRSCard(code,r.front,r.back))})
   const ids=Object.keys(window.v7.srs[code]||{}).filter(x=>!had.has(x))
   return{...u,result:{kind:'card',ids}}
  }
  if(r.kind==='block'){
   const t=value(r,'time'),end=t.end||P.clock(P.mins(t.start)+value(r,'length')),type=value(r,'type'),days=value(r,'repeat')?.days,d=value(r,'date')
   const kind=['study','revision','break'].includes(type)?type:'class',series=days?.length>1?S.uid('sr-'):undefined,ids=[]
   const block={time:t.start+'-'+end,kind,subjectId:id||undefined,title:r.title||undefined,room:value(r,'room'),classType:['L','P','T'].includes(type)?type:undefined,seriesId:series,...extra}
   const u=S.undo.run((r.title||code)+' '+block.time+' added',()=>{for(const target of days?days.map(weekday=>({weekday})):[{date:d||localDate()}])ids.push(P.saveBlock(target,JSON.parse(JSON.stringify(block))).block.id)})
   return{...u,result:{kind:'block',ids}}
  }
  if(r.kind==='task'){
   const repeat=value(r,'repeat'),t=value(r,'time'),before=new Set(todos.map(x=>x.id)),ids=[]
   let due=value(r,'date')||null
   if(!due&&repeat)due=Array.from({length:7},(_,i)=>P.addDays(localDate(),i)).find(k=>repeat.days.includes(S.parseDay(k).getDay()))
   if(!due&&t&&!r.chips.some(c=>c.type==='date'))due=localDate()
   const u=S.undo.run('"'+r.title+'" added',()=>{
    S.quietly(()=>createTasks({task:r.title,subjects:[code],priority:value(r,'priority')||'medium',kind:id?'study':'other',dueDate:due,dueTime:t?.start,estimatedMinutes:value(r,'length'),recurring:C.legacyRepeat(repeat?.days),...extra}))
    for(const x of todos)if(!before.has(x.id)){ids.push(x.id);if(id)x.subjectId=id;if(repeat)x.repeat={days:repeat.days}}
    saveTodosState();renderTodos()
   })
   return{...u,result:{kind:'task',ids}}
  }
  return{ok:false,problem:'Open the form to add this'}
 }
}

// ---------- Chip row ----------

// A tap changes a chip. × puts its words back in the title by quoting them.
ui.chips=(host,reading,/** @type {any} */{onChange}={})=>{
 if(!reading){host.replaceChildren();return}
 const label={subject:'Subject',date:'Date',time:'Time',length:'Length',repeat:'Repeat',priority:'Priority',type:'Type',room:'Room'}
 host.classList.add('st-chips')
 host.innerHTML=reading.chips.map((c,i)=>'<span class="st-chip st-read'+(c.state==='sure'?'':' '+c.state)+'"><button type="button" data-chip="'+i+'" aria-label="'+ui.esc(label[c.type]+' '+c.text+(c.why?'. '+c.why:''))+'">'+ui.esc(c.text)+(c.state==='unclear'?' ?':'')+'</button>'+(c.from<0?'':'<button type="button" data-drop="'+i+'" aria-label="Keep '+ui.esc(c.text)+' as text">×</button>')+'</span>').join('')+
  (reading.offer?'<button type="button" class="st-chip st-offer" data-offer>'+ui.esc(reading.offer.text)+'</button>':'')
 const swap=(c,words)=>{const t=reading.text;onChange?.(c.from<0?t+' '+words:t.slice(0,c.from)+words+t.slice(c.to))}
 host.onclick=e=>{
  const target=e.target.closest('button');if(!target)return
  // The word becomes the priority, so it leaves the title.
  if('offer'in target.dataset){const o=reading.offer,t=reading.text;return onChange?.(o.from==null?t+' !'+o.value:t.slice(0,o.from)+'!'+o.value+t.slice(o.to))}
  if(target.dataset.drop)return swap(reading.chips[target.dataset.drop],'"'+reading.text.slice(reading.chips[target.dataset.drop].from,reading.chips[target.dataset.drop].to)+'"')
  const c=reading.chips[target.dataset.chip];if(!c)return
  const pick=list=>ui.menu(target,list.map(([text,words])=>({label:text,run:()=>swap(c,words)})),label[c.type])
  if(c.type==='subject')return pick((c.options?c.options.map(S.subjects.get):S.subjects.list()).map(x=>[x.code+(x.name?' · '+x.name:''),x.code]))
  if(c.type==='priority')return pick(['Low','Medium','High','Urgent'].map(p=>[p,'!'+p.toLowerCase()]))
  if(c.type==='length')return pick([15,25,30,45,60,90,120].map(n=>[length(n),n+'m']))
  if(c.type==='repeat')return pick([['Every day','every day'],['Every weekday','every weekday'],...DAYS.map(d=>['Every '+d[0].toUpperCase()+d.slice(1),'every '+d.slice(0,3)])])
  ui.popover(target,(el,close)=>{
   const input=document.createElement('input');input.type=c.type==='date'?'date':c.type==='time'&&!c.value?.end?'time':'text'
   input.value=c.type==='date'?c.value||'':c.type==='time'?c.value?.end?c.value.start+'-'+c.value.end:c.value?.start||'':c.text.replace(/^Room /,'')
   input.setAttribute('aria-label',label[c.type]);el.append(input)
   const apply=()=>{if(!input.value)return;close();swap(c,input.value)}
   input.onchange=()=>{if(input.type==='date')apply()}
   input.onkeydown=ev=>{if(ev.key==='Enter'){ev.preventDefault();apply()}}
  },{label:label[c.type]})
 }
}
})()
