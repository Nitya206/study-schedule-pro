// Today. One suggestion to act on, four more beside it, and quiet facts below.
;(()=>{
const S=Study,K=S.kit,ui=S.ui,P=S.planner,esc=ui.esc,plural=ui.plural
const host=S.host('F01')
const today=()=>localDate(),minute=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()}
const subjects=()=>S.subjects.list().filter(x=>x.id!=='s-other')
const codeOf=id=>S.subjects.get(id)?.code||'Free study'
const blockName=b=>b.title||b.activity||S.subjects.get(b.subjectId)?.code||'Block'
// The name with the word for its kind, so a class or a break doesn't read as study.
const nowName=b=>{const name=blockName(b),kind=P.typeLabel(b);return b.kind==='buffer'&&/^buffer$/i.test(name)?kind:P.studies(b)||kind==='Other'?name:b.kind==='class'?name+' class':kind.toLowerCase().includes(name.toLowerCase())?kind:name+' ('+kind.toLowerCase()+')'}
// The name of a block that is still to come. A class or an exam goes by its own name.
const startName=b=>['class','exam'].includes(b.kind)?blockName(b):nowName(b)
const and=list=>list.length<2?list.join(''):list.slice(0,-1).join(', ')+' and '+list.at(-1)
// Until when the running blocks go on together, and which of them began yesterday.
const untilText=list=>{
 const old=list.filter(b=>b.date<today()),many=list.length>1
 return' until '+P.clock(minute()+Math.min(...list.map(b=>b.left)))+(many?', they overlap':'')+(!old.length?'':many?'. '+and(old.map(nowName))+' started yesterday':', started yesterday')
}
const keyOfBlock=b=>'block:'+b.date+'~'+b.id
const TIERS=[['now','Now','Study blocks and classes happening now'],['due','Due','Overdue tasks and tasks due today'],['exam','Exams','Exams in the next 7 days'],['cards','Flashcards','Cards that are due'],['pace','Targets','Subjects behind this week’s target']]
const tiers=()=>({now:true,due:true,exam:true,cards:true,pace:true,...settings.todayTiers})
const usualMin=()=>Math.round((LOBDELL_STEPS?.[1]?.duration||1800)/60)
const counted=filter=>/** @type {any} */(S.sessions).count(filter)
const live=()=>S.session?.current?.()||null
const guard=(fn,fallback)=>{try{return fn()}catch(error){console.warn('[Today] left out',error);return fallback}}

// ---------- What to show ----------

const PINNABLE=/^(task|subject|topic|exam|block|class|cards):/
const freeRow=(minutes,why='')=>({key:'free',kind:'free',subjectId:'s-other',title:'Free study',minutes:minutes||usualMin(),verb:'Start',reasons:why?[{text:why}]:[],start:{subjectId:'s-other',minutes:minutes||usualMin()},exact:!!minutes})
const subjectRow=(id,reasons)=>({key:'subject:'+id,kind:'subject',id,subjectId:id,title:codeOf(id),minutes:usualMin(),verb:'Start',reasons,start:{subjectId:id,minutes:usualMin()}})

// One check-in covers the whole day, so waiting classes share a row.
function joinClasses(rows,hidden){
 const first=rows.find(r=>r.kind==='class');if(!first)return rows
 const date=today(),list=guard(()=>P.unmarkedClasses(date).filter(c=>!hidden.has('class:'+date+'~'+c.id)),[])
 const names=[...new Set(list.map(blockName))]
 const joined=list.length<2?{...first,keys:[first.key]}:{...first,keys:list.map(c=>'class:'+date+'~'+c.id),subjectId:null,subjectIds:list.map(c=>c.subjectId),
  title:names.length===1?names[0]:names.length===2?names.join(' and '):plural(list.length,'class','classes'),reasons:[{text:names.length>2?names.join(', '):plural(list.length,'class','classes')+' to mark',open:'feature:attendance'}]}
 return rows.filter(r=>r.kind!=='class'||r===first).map(r=>r===first?joined:r)
}
function ranked(){
 const state=S.today.get(),date=today(),hidden=new Set(state.notNow.map(x=>x.id)),list=S.recommend({limit:Infinity}),run=P.active()
 // Two running blocks fill the first tier, so a class to mark joins them here.
 const waiting=tiers().now&&!list.some(r=>r.kind==='class')&&guard(()=>P.unmarkedClasses(date).find(c=>!hidden.has('class:'+date+'~'+c.id)),null)
 if(waiting)list.splice(list.findLastIndex(r=>r.tier===1)+1,0,{key:'class:'+date+'~'+waiting.id,kind:'class',id:date+'~'+waiting.id,tier:1,subjectId:waiting.subjectId,title:blockName(waiting),verb:'Check in',reasons:[{text:'Class'+(waiting.start==null?'':' at '+P.clock(waiting.start)),open:'feature:attendance'}]})
 let rows=joinClasses(list.map(r=>r.kind==='task'?{...r,title:taskTitle(todos.find(t=>String(t.id)===String(r.id))||{task:r.title})}:r.kind==='block'?{...r,title:(b=>b?startName(b):r.title)(run.find(b=>keyOfBlock(b)===r.key)),old:r.id.slice(0,10)<date,beside:and(run.filter(b=>keyOfBlock(b)!==r.key).map(nowName))}:r),hidden)
 const pick=state.pick&&state.pick.kind+':'+state.pick.id
 if(pick==='subject:s-other')rows.unshift({...freeRow(),key:pick,pinned:true})
 const first=[pick,...state.pins.map(p=>p.id)].map(k=>rows.find(r=>r.key===k)).filter(Boolean)
 rows=[...new Set([...first,...rows])]
 // A picked subject takes the details of its own block when that block is on now.
 const own=rows[0]?.key===pick&&rows[0].kind==='subject'&&rows.find(r=>r.kind==='block'&&r.subjectId===rows[0].subjectId)
 if(own)rows=[{...own,pinned:true,picked:true},...rows.slice(1).filter(r=>r!==own)]
 else if(rows[0]&&rows[0].key===pick)rows[0]={...rows[0],picked:true}
 const seen=new Set()
 rows=rows.filter(r=>{const again=r.kind==='subject'&&seen.has(r.subjectId);if(r.subjectId&&r.kind!=='class')seen.add(r.subjectId);return!again})
 if(S.isRest(new Date().getDay()))rows=rows.filter(r=>r.tier!==5||r.pinned)
 // A tier shows two rows, and a moved row counts as one of them.
 const more={...list.more},count={}
 for(const r of rows)if(r.pinned)count[r.tier]=(count[r.tier]||0)+1
 rows=rows.filter(r=>{if(r.pinned||!r.tier||r.tier===1)return true;count[r.tier]=(count[r.tier]||0)+1;if(count[r.tier]<=2)return true;more[r.tier]=(more[r.tier]||0)+1;return false})
 return{rows,more,failed:list.failed||[],state,pick}
}
// The block that starts within ten minutes comes before anything else.
function soon(rows,state){
 const b=P.next(),wait=b?b.start-minute():Infinity
 if(wait>=10||rows[0]?.picked||rows[0]?.kind==='block'||P.current())return null
 const key='block:'+today()+'~'+b.id
 if(state.notNow.some(x=>x.id===key))return null
 const row={key,kind:'block',id:today()+'~'+b.id,subjectId:b.subjectId,title:startName(b),minutes:b.end-b.start,soon:true,reasons:[{text:'Starts at '+P.clock(b.start),open:key}]}
 return P.studies(b)?{...row,verb:'Start',start:{subjectId:b.subjectId,blockId:b.id,minutes:b.end-b.start}}:{...row,verb:'',place:b.room}
}
function fallback(){
 const list=subjects(),on=Object.values(tiers()).some(Boolean)
 if(!list.length)return{...freeRow(25),kind:'new'}
 if(!on){
  const last=S.read('study_focus_prefs_v1',{}).last?.subjectId||S.sessions.list()[0]?.subjectId,x=last&&list.find(y=>y.id===last)
  return{...(x?subjectRow(x.id,[{text:'Your last subject',open:'subject:'+x.id}]):freeRow()),off:true}
 }
 const low=list.map(x=>({x,p:S.targets.pace(today(),x.id)})).filter(({p})=>p.targetSec&&p.doneSec<p.targetSec).sort((a,b)=>a.p.doneSec/a.p.targetSec-b.p.doneSec/b.p.targetSec)[0]
 return low?subjectRow(low.x.id,[{text:ui.hours(low.p.doneSec)+' of '+ui.hours(low.p.targetSec)+' this week',open:'subject:'+low.x.id}]):freeRow()
}
// Due and pinned tasks that no row shows, split the way the Tasks lists are.
function dueLeft(rows,l,state){
 if(!tiers().due)return{late:0,due:0,pinned:0}
 const date=today(),off=new Set([...rows.map(r=>r.key),...state.notNow.map(x=>x.id),...(l?.taskId!=null?['task:'+l.taskId]:[])])
 const open=todos.filter(t=>!t.completed&&!t.archived&&!t.notDone&&(t.pinned||t.dueDate&&t.dueDate<=date)&&!off.has('task:'+t.id)&&!P.waitsFor(t))
 const late=open.filter(t=>t.dueDate&&t.dueDate<date).length,due=open.filter(t=>t.dueDate===date).length
 return{late,due,pinned:open.length-late-due}
}
const goalSec=()=>S.targets.day(today())*3600
const doneSec=()=>S.sessions.total({from:today(),to:today()})
// Study of the running session since midnight. The rest of it belongs to yesterday.
function liveToday(l){
 if(!l?.countedSec)return 0
 const day=S.parseDay(today()).getTime(),before=(S.read('study_live_session_v1',null)?.segments||[]).filter(s=>['study','process'].includes(s.step)).reduce((n,s)=>n+Math.max(0,Math.min(s.end??Date.now(),day)-s.start)/1000,0)
 return Math.max(0,l.countedSec-before)
}
function model(){
 const{rows,more,failed,state,pick}=ranked(),early=guard(()=>soon(rows,state),null)
 let all=early?[early,...rows.filter(r=>r.key!==early.key)]:rows,lead=all[0]||null
 const late=minute()>=(P.mins(P.settings().end)??1320),goal=goalSec()
 const pressing=rows.some(r=>r.kind==='block'||r.tier===2||r.tier===3&&r.reasons.some(x=>/today|tomorrow/.test(x.text)))
 if(subjects().length&&late&&!lead?.picked&&(goal&&doneSec()>=goal||!pressing)){lead={key:'over',kind:'over'};all=[lead,...all]}
 else if(!lead&&S.isRest(new Date().getDay()))lead={key:'rest',kind:'rest'}
 else if(!lead)lead=fallback()
 const l=live()
 // The running record is already on screen, so its row leaves the queue.
 const spare=all.filter(r=>r!==lead||l).filter(r=>r.kind!=='over'&&!(l&&(l.taskId!=null?r.kind==='task'&&String(r.id)===String(l.taskId):['subject','block'].includes(r.kind)&&r.subjectId===l.subjectId)))
 const queue=spare.slice(0,4),left=/** @type {any} */({...more,urgent:urgentCount(),tasks:dueLeft([lead,...spare.slice(0,4)],l,state)})
 for(const r of spare.slice(4))if(r.tier)left[r.tier]=(left[r.tier]||0)+1
 return{lead,queue,all,left,failed,state,pick,live:l}
}

// ---------- Page ----------

host.innerHTML='<header class="f01-head"><h2 data-f01="date"></h2><p data-f01="hello"></p></header><div data-f01="since"></div>'+
 '<div class="f01-top"><section class="fx-panel f01-hero" data-f01="hero" tabindex="0" aria-labelledby="f01-title"><div class="f01-lead" data-f01="lead"></div><div class="f01-clock" data-f01="clock"></div><div class="f01-main" data-f01="main"></div></section>'+
 '<section class="fx-panel f01-queue" data-f01="queue" aria-label="Up next"><div data-f01="queue-head"></div><ol class="fx-list" data-f01="list"></ol><div data-f01="queue-foot"></div></section>'+
 '<div class="f01-facts" data-f01="facts"></div></div>'+
 '<div data-f01="setup"></div><div data-f01="capture"></div>'+
 '<div class="f01-pair"><section class="fx-panel f01-plan" data-f01="plan" aria-label="Today’s plan"></section><section class="fx-panel f01-goal" data-f01="goal" aria-label="Daily goal"></section></div>'+
 '<div class="f01-pair even" data-f01="trends"></div>'
/** @param {string} name @returns {HTMLElement} */
const part=name=>host.querySelector('[data-f01="'+name+'"]')
const hero=part('hero'),queueBox=part('queue'),list=part('list')
const drawn=new Map()
const put=(name,html)=>{
 const el=part(name);if(drawn.get(name)===html&&!el.dataset.stale)return
 if(K.draw(el,html))drawn.set(name,html)
 el.hidden=!html
}
// The field, its preview and its examples keep their ids, which the Hub and typed links use.
const capture=document.querySelector('.captureDesk')
if(capture)part('capture').append(capture)
capture?.querySelector('#v8CaptureGo')?.classList.add('fx-btn','small','primary')
const tide=document.querySelector('#v8Today .vision-tide')
if(tide)hero.prepend(tide)
S.session?.strip?.(part('clock'),{origin:''})

const act=(name,label,options={})=>K.button(label,{...options,attrs:{'data-do':name,...options.attrs}})
// A plain fact (a time, a date, a due day) draws solid; the planner's own judgement stays dashed.
const FACT=/^(Planned until|Starts at|Class\b|Due\b|Overdue\b|Pinned$)|\b(today|tomorrow|yesterday|days ago|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|\d{1,2} [A-Z][a-z]{2}|[A-Z][a-z]{2} \d{1,2})$/
const judged=text=>/\b(left|free|behind|short|need|needs|of)\b/i.test(text)
const chip=r=>K.chip(r.text,{tone:(FACT.test(r.text)&&!judged(r.text)?'':'auto ')+(/^Overdue/.test(r.text)?'warn ':'')+'f01-chip',attrs:r.open?{'data-open':r.open}:undefined})
// The hero's one action and its partner use the large button.
const big=(name,label,options={})=>act(name,label,{...options,kind:((options.kind||'')+' large').trim()})
const taskOf=r=>r.kind==='task'?todos.find(t=>String(t.id)===String(r.id)):null
const overdue=t=>S.tasks?.isOverdue?S.tasks.isOverdue(t)&&!t.ritual:!t.completed&&!t.archived&&!t.notDone&&!t.ritual&&!!t.dueDate&&t.dueDate<today()
// Ritual and shopping names are stored with escaped characters.
const taskTitle=t=>t.ritual||t.shopping?String(t.task??'').replace(/&(amp|lt|gt);/g,(_,k)=>({amp:'&',lt:'<',gt:'>'}[k])):String(t.task??'')
const isStudy=t=>!!t&&!t.ritual&&!t.shopping&&!t.budget&&t.kind!=='other'
const timed=r=>r.minutes&&(r.kind!=='task'||isStudy(taskOf(r)))
const span=n=>n<60?n+' min':Math.floor(n/60)+' h'+(n%60?' '+n%60+' min':'')
const lengthOf=r=>!timed(r)?'':span(r.minutes)+(r.fitted?' before '+startName(r.fitted):'')
// The place that holds the record behind a row.
const placeOf=r=>r.kind==='class'?'feature:attendance':r.kind==='cards'?'feature:srs':['task','exam','topic','block','subject'].includes(r.kind)&&r.subjectId!=='s-other'?r.key:''
const KICKER={block:'Scheduled now',task:'Due',topic:'Exam coming up',exam:'Exam coming up',class:'Class to mark',cards:'Flashcards',subject:'Behind this week',free:'Free study'}
const kicker=r=>r.picked?'Your pick':r.off?'Suggestions are off':r.soon?'Starts soon':r.kind==='subject'&&r.tier!==5?'Good to do next':r.kind==='task'&&r.tier===3?'Exam coming up':r.kind==='task'&&!/^(Due|Overdue)/.test(r.reasons[0]?.text||'')?'Next task':KICKER[r.kind]
function heroReasons(r){
 const out=[...r.reasons],examId=r.start?.examId??(r.kind==='exam'?r.id:null)
 const need=examId!=null&&guard(()=>S.marks?.needFor?.(examId),null)
 if(need?.text)out.push({text:need.text,open:'mark:'+need.courseId})
 if(r.kind==='class')for(const x of riskText(r))out.push(x)
 return out.slice(0,5)
}
function heroRow(m){
 const r=m.lead,t=taskOf(r),startable=!!r.start&&(!t||isStudy(t)),buttons=[]
 if(startable)buttons.push(big('start','Start',{kind:'primary',iconName:'play'}))
 if(t)buttons.push(big('done','Done',{kind:startable?'':'primary',iconName:'check'}))
 if(r.kind==='class')buttons.push(big('checkin','Check in',{kind:'primary',iconName:'calendar-check'}))
 if(r.kind==='cards')buttons.push(big('review','Review',{kind:'primary',iconName:'layers'}))
 if(startable&&!t&&r.minutes>25)buttons.push(big('quick','Quick 25',{iconName:'zap'}))
 if(r.soon&&!r.start)buttons.push(K.button('View '+(P.block(...r.id.split('~'))?.kind==='class'?'class':'block'),{kind:'large',attrs:{'data-open':r.key}}))
 const links=[]
 if(subjects().length)links.push(act('change','Change subject',{kind:'quiet',small:true}))
 if(r.picked)links.push(act('unpick','Back to suggestion',{kind:'quiet',small:true}))
 else if(PINNABLE.test(r.key)&&r.tier)links.push(act('later','Not now',{kind:'quiet',small:true}))
 if(r.off)links.push(act('why','Turn on suggestions',{kind:'quiet',small:true}))
 const about=[lengthOf(r),r.kind!=='subject'&&r.subjectId&&codeOf(r.subjectId)!==r.title&&(r.subjectId!=='s-other'||r.kind!=='free')&&r.subjectId!=='s-other'?codeOf(r.subjectId):'',r.place,r.old&&'started yesterday'].filter(Boolean)
 const reasons=heroReasons(r),place=placeOf(r)
 return'<p class="f01-kicker">'+esc(kicker(r))+'</p><h3 id="f01-title"'+(r.title.length>34?' class="long"':'')+'>'+(place?'<button type="button" data-open="'+esc(place)+'">'+esc(r.title)+'</button>':esc(r.title))+'</h3>'+
  (about.length?'<p class="f01-about">'+about.map(esc).join(' · ')+'</p>':'')+
  (reasons.length?'<div class="f01-chips">'+reasons.map(chip).join('')+'</div>':'')+
  booked(r)+
  '<div class="fx-actions f01-go">'+buttons.join('')+'</div>'+(links.length?'<div class="fx-actions f01-links">'+links.join('')+'</div>':'')
}
// What else runs now. A study block can take the place of the suggestion.
function booked(r){
 const run=P.active(),lead=r.kind==='block'&&run.find(b=>keyOfBlock(b)===r.key)
 const other=run.filter(b=>b!==lead&&(lead||!P.studies(b)||b.subjectId!==r.subjectId)&&!(r.kind==='class'&&b.kind==='class'))
 if(!other.length)return''
 const study=other.filter(P.studies),text=and(other.map(nowName))+(other.length>1?' are ':' is ')+(lead?'also ':'')+'scheduled'+untilText(other)+(lead&&other.length<2?', they overlap':'')
 return'<p class="f01-booked"><span>'+esc(text)+'</span>'+study.map(b=>act('use',study.length>1?'Use '+startName(b):'Use',{small:true,attrs:{'data-block':keyOfBlock(b),...(study.length>1?{}:{'aria-label':'Use '+startName(b)})}})).join('')+'</p>'
}
const newStudent=()=>'<p class="f01-kicker">Start here</p><h3 id="f01-title">Study for 25 min</h3><p class="f01-about">No setup needed. The time is saved as free study.</p><div class="fx-actions f01-go">'+big('start','Start 25 min',{kind:'primary',iconName:'play'})+'</div>'
const restDay=()=>'<p class="f01-kicker">Rest day</p><h3 id="f01-title">Nothing is due today</h3><p class="f01-about">A rest day keeps your streak.</p>'+booked({key:'rest'})+'<div class="fx-actions f01-go">'+big('free','Free study',{iconName:'play'})+'</div><div class="fx-actions f01-links">'+act('change','Choose a subject',{kind:'quiet',small:true})+'</div>'
function dayOver(){
 const goal=goalSec(),done=doneSec(),date=P.addDays(today(),1),first=P.on(date).blocks.find(b=>P.busy(b)&&b.start!=null)
 return'<p class="f01-kicker">Day is over</p><h3 id="f01-title">'+(done?esc(ui.hours(done))+' studied today':'That’s it for today')+'</h3><p class="f01-about">'+(goal&&done>=goal?'You reached your goal. ':goal&&done?esc(ui.hours(goal-done))+' under your goal. ':'')+
  (first?'Tomorrow starts with '+esc(startName(first))+' at '+esc(P.clock(first.start))+'.':'Nothing is scheduled tomorrow.')+'</p>'+booked({key:'over'})+'<div class="fx-actions f01-go">'+(S.logbook?.daily?big('daily','Review the day',{kind:'primary',iconName:'notebook-pen'}):'')+
  K.button('See tomorrow',{kind:'large',iconName:'calendar-days',attrs:{'data-do':'tomorrow'}})+'</div><div class="fx-actions f01-links">'+act('change','Keep studying',{kind:'quiet',small:true})+'</div>'
}
function liveLead(l){
 const t=todos.find(x=>String(x.id)===String(l.taskId)),title=t?taskTitle(t):codeOf(l.subjectId),word=l.mine===false?'Running on another device':l.state==='paused'?'Paused':l.state==='ended'?'Time is up':l.step==='break'?'On a break':'In session'
 return'<p class="f01-kicker">'+word+'</p><h3 id="f01-title"'+(title.length>34?' class="long"':'')+'>'+esc(title)+'</h3><p class="f01-about">'+(t&&l.subjectId!=='s-other'?esc(codeOf(l.subjectId))+' · ':'')+'Started '+esc(P.clock(minuteOf(l.startedAt)))+(l.plannedSec?' · '+span(Math.round(l.plannedSec/60))+' planned':'')+'</p>'
}
const minuteOf=ms=>{const d=new Date(ms);return d.getHours()*60+d.getMinutes()}
const liveLinks=l=>'<div class="fx-actions f01-links">'+act('timer','Open timer',{kind:'quiet',small:true})+(l.mine===false||l.state==='ended'?'':act('focus','Full screen',{kind:'quiet',small:true})+act('change','Change subject',{kind:'quiet',small:true}))+'</div>'
function drawHero(m){
 const l=m.live
 hero.dataset.state=l?l.state:m.lead.kind
 hero.classList.toggle('live',!!l)
 put('lead',l?liveLead(l):'')
 put('main',l?liveLinks(l):m.lead.kind==='new'?newStudent():m.lead.kind==='rest'?restDay():m.lead.kind==='over'?dayOver():heroRow(m))
 part('clock').hidden=!S.session
}

// ---------- Queue ----------

const GONE={task:'Done',class:'Checked in',cards:'Reviewed'}
const goneWord=r=>{const t=taskOf(r);return r.kind==='task'&&!t?.completed?'Removed':GONE[r.kind]||'Finished'}
function verbOf(r,m){
 // Undo takes the place of Done, so the row keeps its width and height.
 if(r.gone)return taskOf(r)?.completed?act('undone','Undo',{small:true,attrs:{'aria-label':'Undo done: '+r.title}}):'<span class="f01-slot" aria-hidden="true"></span>'
 const label=r.title
 if(r.kind==='task')return act('done','Done',{small:true,attrs:{'aria-label':'Done: '+label}})
 if(r.kind==='class')return act('checkin','Check in',{small:true})
 if(r.kind==='cards')return act('review','Review',{small:true})
 if(!r.start)return''
 return m.live?m.live.mine===false||m.live.state==='ended'?'':act('switch','Switch',{small:true,attrs:{'aria-label':'Switch to '+label}}):act('start','Start',{small:true,attrs:{'aria-label':'Start '+label}})
}
function queueRow(r,m){
 const place=placeOf(r),reason=r.reasons[0],length=lengthOf(r),code=!['subject','class','cards'].includes(r.kind)&&r.subjectId&&r.subjectId!=='s-other'&&codeOf(r.subjectId)!==r.title?codeOf(r.subjectId):''
 return'<li class="fx-row f01-row'+(r.gone?' gone':'')+'" tabindex="-1" data-id="'+esc(r.key)+'"><button type="button" class="f01-grip" data-handle tabindex="-1" aria-hidden="true"></button><div class="grow">'+
  (place?'<button type="button" class="title" data-open="'+esc(place)+'">'+esc(r.title)+'</button>':'<span class="title">'+esc(r.title)+'</span>')+
  '<span class="fx-meta">'+(code?'<span>'+esc(code)+'</span>':'')+(r.gone?'<span class="f01-gone">'+esc(goneWord(r))+'</span>':reason?'<span'+(/^Overdue|behind/.test(reason.text)?' class="fx-warn"':'')+'>'+esc(reason.text+(r.old?', started yesterday':'')+(r.beside?', overlaps '+r.beside:''))+'</span>':'')+(length?'<span>'+esc(length)+'</span>':'')+'</span></div>'+
  '<div class="f01-verb">'+verbOf(r,m)+'<button type="button" class="fx-btn quiet small only f01-more" data-do="more" aria-label="More for '+esc(r.title)+'"'+(r.gone?' disabled':'')+'>'+K.icon('ellipsis')+'</button></div></li>'
}
function restLinks(m){
 const n=m.left,out=[],{late,due,pinned}=n.tasks
 // Each link opens the list that holds the tasks it counts.
 if(late)out.push(['overdue',late+' more overdue'])
 if(due)out.push(['duetoday',due+' more due today'])
 if(pinned)out.push(['pinned',pinned+' more pinned'])
 if(n[3])out.push(['exams',plural(n[3],'more exam')])
 if(n[5]&&!S.isRest(new Date().getDay()))out.push(['behind',plural(n[5],'more subject')+' behind'])
 return out.map(([id,text])=>act('go:'+id,text,{kind:'quiet',small:true})).join('')
}
const FAILED={Schedule:'schedule',Tasks:'todos',Exams:'exams',Flashcards:'srs',Targets:'analytics'}
function drawQueue(m){
 const on=Object.values(tiers()).some(Boolean)
 // While the list is out of date, its one header action refreshes it. It takes the place of the order actions,
 // so neither the header nor the footer gains a line.
 put('queue-head','<header class="f01-bar"><h3>Up next</h3><div class="fx-actions">'+(m.changed?act('fresh','New suggestions',{kind:'quiet',small:true,iconName:'sparkle'}):
  (m.state.pins.length?act('unorder','Suggested order',{kind:'quiet',small:true}):'')+act('why','Why this order',{kind:'quiet',small:true}))+'</div></header>')
 K.draw(list,m.queue.map(r=>queueRow(r,m)).join(''))
 const links=restLinks(m)
 put('queue-foot',(m.queue.length?'':'<p class="fx-note f01-clear">'+(!on?'Suggestions are off.':m.lead.kind==='new'?'Your tasks, classes and exams will show here.':'Nothing else needs you today.')+'</p>')+
  (links?'<div class="fx-actions f01-rest">'+links+'</div>':'')+
  // The number on the Plan button in words. A held queue keeps the line, so its rows stay in place.
  (m.left.urgent?'<p class="fx-note f01-urgent">Plan counts <button type="button" class="f01-link" data-do="go:urgent">'+plural(urgentCount(),'urgent task')+'</button>: '+URGENT+'</p>':'')+(m.failed.length?'<p class="fx-note fx-warn">Some items could not load. '+m.failed.map(x=>'<button type="button" class="f01-link" data-open="feature:'+FAILED[x]+'">Open '+esc(S.featureName(FAILED[x]))+'</button>').join(' ')+'</p>':''))
}

// ---------- Facts ----------

const riskRank=o=>(o.below?0:1e3)+(Number.isFinite(o.misses)?o.misses*10:0)+(o.pct??100)/100
const atRisk=o=>!!o&&o.H>0&&(o.below||o.misses<=1)&&o.R!==0
const courseId=c=>c.subjectId||S.subjects.byCode(String(c.name).split(':')[0].trim())?.id
const risks=()=>S.attendance?.outlook?guard(()=>(attendanceState.subjects||[]).filter(c=>!c.archived&&!S.links.dismissed('attendance:'+c.id)).map(c=>({c,o:S.attendance.outlook(c.id)})).filter(x=>atRisk(x.o)).sort((a,b)=>riskRank(a.o)-riskRank(b.o)),[]):[]
function riskText(r){
 const ids=[].concat(r.subjectIds||r.subjectId).filter(Boolean)
 return risks().filter(x=>ids.includes(courseId(x.c))).slice(0,1).map(x=>({text:codeOf(courseId(x.c))+': '+x.o.text,open:'course:'+x.c.id}))
}
function drawFacts(m){
 const rows=[m.lead,...m.queue],out=[],exam=P.exams().find(x=>!rows.some(r=>r.key==='exam:'+x.id))
 if(exam){
  const need=guard(()=>S.marks?.needFor?.(exam.id),null),ready=guard(()=>P.readiness(exam),null)
  out.push('<button type="button" class="f01-fact" data-open="exam:'+esc(exam.id)+'"><strong>'+esc(S.records.exam.title(exam))+'</strong><span>'+esc(ui.date(exam.date))+', '+esc(inDays(exam.date))+(need?.text?' · '+esc(need.text):'')+(ready?.label==='Short'?' · <em class="fx-warn">'+esc(ready.text)+'</em>':'')+'</span></button>')
 }
 const shown=rows.filter(r=>r.kind==='class').flatMap(r=>[].concat(r.subjectIds||r.subjectId)),risk=m.lead.kind==='class'&&!m.live?risks().find(x=>!shown.includes(courseId(x.c))):risks()[0]
 if(risk)out.push('<button type="button" class="f01-fact" data-open="course:'+esc(risk.c.id)+'"><strong>'+esc(String(risk.c.name).split(':')[0])+' attendance</strong><span'+(risk.o.below||risk.o.misses<=0?' class="fx-warn"':'')+'>'+(risk.o.pct==null?'':Math.floor(risk.o.pct*10)/10+'% · ')+esc(risk.o.text)+'</span></button>')
 put('facts',out.join(''))
}
const inDays=date=>{const n=ui.daysTo(date);return n===0?'today':n===1?'tomorrow':'in '+n+' days'}

// ---------- While you were away ----------

const seenDay=t=>{const d=new Date(t.completedAt||NaN);return Number.isFinite(d.getTime())?localDate(d):''}
function drawSince(){
 const last=[S.sessions.list()[0]&&S.sessions.day(S.sessions.list()[0]),...todos.filter(t=>t.completed).map(seenDay)].filter(Boolean).sort().at(-1)
 if(live()||!last||-ui.daysTo(last)<3)return put('since','')
 const late=todos.filter(t=>overdue(t)&&t.dueDate>=last).length
 const missed=guard(()=>S.attendance?.unmarkedDays?.()||[],[]).filter(d=>d.date>=last),classes=missed.reduce((n,d)=>n+d.list.length,0),out=[]
 if(late)out.push(act('go:overdue',plural(late,'task')+' overdue',{small:true}))
 if(classes)out.push(act('missed',plural(classes,'class','classes')+' unmarked',{small:true,attrs:{'data-date':missed.at(-1).date}}))
 put('since',out.length?'<div class="f01-since"><span>Since '+esc(ui.date(last,-ui.daysTo(last)<7?{weekday:'short'}:undefined))+'</span>'+out.join('')+'</div>':'')
}

// ---------- Plan, goal and trends ----------

const word=b=>{const kind=P.typeLabel(b);return b.cancelled?'Cancelled':b.suspended?'No class':b.state==='skipped'?'Skipped':kind==='Other'?'':kind}
const blockNote=b=>[word(b),b.date<today()&&P.busy(b)&&'started yesterday',b.state==='shifted'&&b.patternTime&&'was '+b.patternTime,P.busy(b)&&(b.clashes.length||P.nearClashes(b.date,b.id).length)&&'overlaps'].filter(Boolean).join(', ')
function drawPlan(m){
 const date=today(),day=P.on(date),blocks=day.blocks.filter(b=>b.start!=null&&b.end!=null),active=blocks.filter(b=>P.busy(b)),now=minute(),rows=S.sessions.list({from:date,to:date}),run=P.active()
 // A block that crossed midnight fills the start of today.
 const crossed=P.on(P.addDays(date,-1)).blocks.filter(b=>P.busy(b)&&b.end>1440)
 const head=(sub,actions)=>'<header class="f01-bar"><div><h3>Today’s plan</h3>'+(sub?'<p class="fx-note">'+sub+'</p>':'')+'</div><div class="fx-actions">'+actions+'</div></header>'
 if(!blocks.length&&!crossed.length&&!rows.length&&liveToday(m.live)<60)return put('plan',head('','')+K.empty(day.label||'Nothing scheduled today',P.hasTimetable()||!subjects().length?K.button('Open schedule',{small:true,attrs:{'data-open':'feature:schedule'}}):K.button('Add timetable',{small:true,attrs:{'data-do':'timetable'}}),'calendar-days'))
 const open=P.mins(P.settings().start)??480,close=P.mins(P.settings().end)??1320,at=s=>Math.max(0,(s.start-S.parseDay(date).getTime())/6e4)
 const from=crossed.length?0:Math.floor(Math.min(open,now,...active.map(b=>b.start),...rows.map(at))/60)*60,to=Math.ceil(Math.max(close,...active.map(b=>Math.min(1440,b.end)),now+1)/60)*60
 const x=n=>((Math.min(to,Math.max(from,n))-from)/(to-from)*100).toFixed(2)
 const box=(a,b,cls)=>'<i class="'+cls+'" style="left:'+x(a)+'%;width:'+Math.max(.6,+x(b)-+x(a)).toFixed(2)+'%"></i>',tone=b=>b.kind==='class'?'class':P.studies(b)?'study':b.kind==='exam'?'exam':'rest'
 const study=active.filter(P.studies),load=P.load(date),past=study.reduce((n,b)=>n+Math.max(0,Math.min(b.end,now)-b.start),0),done=doneSec()/60,running=liveToday(m.live)/60,behind=Math.round(past-done-running)
 const listed=[...crossed,...blocks],next=P.next(),classes=active.filter(b=>b.kind==='class').length,link=(b,name)=>'<button type="button" class="f01-link" data-open="'+esc(keyOfBlock(b))+'">'+esc(name)+'</button>'
 const say=[run.length&&and(run.map(b=>link(b,nowName(b))))+esc(untilText(run)),next&&'Next '+link(next,startName(next))+' at '+esc(P.clock(next.start))].filter(Boolean).join(' · ')||(!blocks.length&&day.label?esc(day.label):listed.length?'No more blocks today':'No blocks today')
 const label=[classes&&plural(classes,'class','classes'),load.sum&&span(load.sum)+' of study planned'+(load.overlap?' ('+span(load.overlap)+' overlap counted twice)':''),span(Math.round(done))+' done',running>=1&&span(Math.round(running))+' in this session'].filter(Boolean).join(', ')
 const hours=Array.from({length:Math.floor((to-from)/60)+1},(_,i)=>from+i*60).filter(h=>h%240===0||h===from&&(240-h%240)>90)
 put('plan',head(say,K.button('Open schedule',{kind:'quiet',small:true,attrs:{'data-open':'feature:schedule'}}))+
  '<div class="f01-line" role="img" aria-label="'+esc(label)+'"><div>'+crossed.map(b=>box(0,b.end-1440,tone(b)+' crossed')).join('')+active.map(b=>box(b.start,Math.min(1440,b.end),tone(b))).join('')+'</div><div class="did">'+rows.map(s=>box(at(s),at({start:S.sessions.end(s)}),'done')).join('')+'</div><b style="left:'+x(now)+'%"></b></div>'+
  '<div class="f01-hours" aria-hidden="true">'+hours.map(h=>'<span'+(to-from>=1200&&h%480===240?' class="mid"':'')+' style="left:'+x(h)+'%">'+P.clock(h)+'</span>').join('')+'</div>'+
  (behind>=30&&m.lead.kind!=='over'?'<div class="f01-behind"><span>'+esc(span(behind))+' behind today’s plan</span>'+act('replan','Replan',{small:true})+'</div>':'')+
  (listed.length?'<details data-key="f01-blocks"'+(planOpen?' open':'')+'><summary>'+esc(label)+'</summary><ul class="fx-list">'+listed.map(b=>'<li class="fx-row f01-block'+(P.busy(b)?'':' off')+'"><span class="fx-num">'+esc(P.clock(b.start)+'-'+P.clock(b.end))+'</span><button type="button" class="grow title" data-open="'+esc(b.origin==='exam'?'exam:'+b.examId:keyOfBlock(b))+'">'+esc(blockName(b))+'</button><span class="fx-note">'+esc(blockNote(b))+'</span></li>').join('')+'</ul></details>':'<p class="fx-note f01-clear">'+esc(label)+'</p>'))
}
// The block list starts open where there is room beside the goal.
let planOpen=innerWidth>1100
part('plan').addEventListener('toggle',e=>{const d=/** @type {any} */(e.target);if(d.dataset?.key==='f01-blocks')planOpen=d.open},true)
function drawGoal(){
 const goal=goalSec(),done=doneSec(),week=S.week(),weekDone=S.sessions.total({from:week.from,to:week.to}),target=S.targets.week(today()).hours*3600,s=S.streak()
 const day={from:today(),to:today()},logged=counted({...day,source:'log'}),count=counted(day),min=+settings.streakMinMinutes
 put('goal','<header class="f01-bar"><div><h3>Daily goal</h3><p class="fx-note">'+esc(new Date().toLocaleDateString(undefined,{weekday:'long'}))+'’s hours. '+(min?'Your streak counts days from '+min+' min.':'Your streak uses it.')+'</p></div>'+act('goal','',{kind:'quiet',small:true,iconName:'pencil-line',attrs:{'aria-label':'Edit daily goal'}})+'</header><div class="f01-goalrow">'+
  K.dial({value:goal?done/goal:done?1:0,text:ui.hours(done),sub:goal?'of '+ui.hours(goal):'Rest day',label:ui.hours(done)+' studied today'+(goal?' of '+ui.hours(goal):', rest day'),size:124})+
  '<div class="f01-side"><button type="button" class="f01-fact" data-do="sessions" data-date="'+today()+'"><strong>'+plural(count,'session')+'</strong><span>'+(logged?logged+' logged by hand':'today')+'</span></button>'+
  '<button type="button" class="f01-fact" data-do="streak"><strong>'+(s.current?s.current+'-day streak':'No streak yet')+'</strong><span>'+(!goal?'Rest day':s.todayMet?'Today counts':/min/.test(s.rule)?'Needs '+esc(s.rule):'Needs your daily goal')+'</span></button>'+
  '<button type="button" class="f01-fact" data-open="feature:analytics"><strong data-total="week">'+ui.hours(weekDone)+'</strong><span>'+(target?'of your '+ui.hours(target)+' weekly target':'this week, no weekly target')+'</span></button></div></div>'+
  '<div class="fx-actions f01-links">'+(live()?'':act('free','Free study',{small:true}))+(S.logbook?.open?act('log','Log time',{small:true}):'')+act('target',target?'Weekly target':'Set weekly target',{kind:'quiet',small:true,attrs:{'aria-label':target?'Change the weekly target, '+ui.hours(target):'Set weekly target'}})+'</div>')
}
function drawTrends(){
 const from=P.addDays(today(),-6),list=subjects()
 if(!counted({from,to:today()})&&!list.length)return put('trends','')
 const days=Array.from({length:7},(_,i)=>P.addDays(from,i)),sums=S.sessions.totals({from,to:today(),by:'day'}),top=1.12*Math.max(3600,...days.map(d=>Math.max(sums[d]||0,S.targets.day(d)*3600)))
 const bars=days.map(d=>{const sec=sums[d]||0,goal=S.targets.day(d)*3600,n=counted({from:d,to:d});return'<button type="button" class="f01-day'+(d===today()?' now':'')+'" data-do="sessions" data-date="'+d+'" aria-label="'+esc(ui.date(d)+', '+ui.hours(sec)+', '+plural(n,'session'))+'"><span class="bar"><i style="height:'+(sec/top*100).toFixed(1)+'%"></i>'+(goal?'<b style="bottom:'+(goal/top*100).toFixed(1)+'%"></b>':'')+'</span><small>'+esc(ui.date(d,{weekday:'short'}))+'</small><span class="fx-num">'+(sec?ui.hours(sec).split(' ').map(x=>'<span>'+esc(x)+'</span>').join(' '):'0m')+'</span></button>'}).join('')
 const week=S.week(),rows=list.map(x=>({x,goal:S.targets.week(today(),x.id).hours*3600,done:S.sessions.total({from:week.from,to:week.to,subjectId:x.id})}))
 // Studied subjects without a target keep a place in the six rows.
 const aimed=rows.filter(r=>r.goal).sort((a,b)=>a.done/a.goal-b.done/b.goal),free=rows.filter(r=>!r.goal&&r.done).sort((a,b)=>b.done-a.done),kept=Math.min(free.length,Math.max(2,6-aimed.length)),left=aimed.length+free.length-6
 put('trends','<section class="fx-panel f01-week" aria-label="Last 7 days"><header class="f01-bar"><div><h3>Last 7 days</h3><p class="fx-note">The line marks each day’s goal</p></div></header><div class="f01-days">'+bars+'</div></section>'+
  '<section class="fx-panel" aria-label="Subjects this week"><header class="f01-bar"><div><h3>Subjects this week</h3><p class="fx-note">Time against each subject’s weekly target</p></div>'+K.button('Analytics',{kind:'quiet',small:true,attrs:{'data-open':'feature:analytics'}})+'</header>'+
  (aimed.length+free.length?aimed.slice(0,6-kept).map(r=>'<button type="button" class="f01-share" data-open="subject:'+esc(r.x.id)+'"><strong>'+esc(r.x.code)+'</strong>'+K.meter({value:r.done,target:r.goal,max:Math.max(r.goal,r.done),color:r.x.color||'',label:ui.hours(r.done)+' of '+ui.hours(r.goal)})+'<span class="fx-num">'+ui.hours(r.done)+' / '+ui.hours(r.goal)+'</span></button>').join('')+free.slice(0,kept).map(r=>'<div class="f01-share none"><button type="button" class="f01-link" data-open="subject:'+esc(r.x.id)+'">'+esc(r.x.code)+'</button><span class="fx-note">'+ui.hours(r.done)+', no target set</span>'+act('target','Set target',{small:true,attrs:{'data-subject':r.x.id,'aria-label':'Set a weekly target for '+r.x.code}})+'</div>').join('')+(left>0?'<p class="fx-note">'+left+' more in Analytics</p>':''):K.empty('Weekly targets show your balance here.',act('subjects','Set targets',{small:true})))+'</section>')
}
const wantsSetup=()=>S.setup?S.setup.needed():!subjects().length
function drawSetup(){
 put('setup',wantsSetup()?'<section class="fx-panel f01-setup"><header class="f01-bar"><div><h3>Set up your term</h3><p class="fx-note">Suggestions follow your subjects, tasks and exams.</p></div></header><textarea class="fx-input" rows="3" data-paste aria-label="Paste your subjects or portal marks" placeholder="Paste your course list, one per line. For example:&#10;CSE205: Data Structures 4"></textarea><div class="fx-actions">'+
  act('paste','Check list')+act('addone','Add one by one')+(S.setup?act('skipsetup','Skip',{kind:'quiet'}):'')+'</div></section>':'')
}

// ---------- Drawing ----------

/** @type {any} */
let shown=null
let pressed=false,late=false,queued=false,force=false,anchorIn=false,ready=false
const visible=()=>document.body.dataset.activeSub==='today'
const busy=()=>queueBox.contains(document.activeElement)||pressed||anchorIn&&!!document.querySelector('.st-popover')
const same=(a,b)=>a.length===b.length&&a.every((r,i)=>r.key===b[i].key)
// While the queue is in use its rows stay in place, and finished rows say so.
function hold(m){
 if(!shown||force||!!shown.live!==!!m.live||!busy())return m
 const now=new Map(m.all.map(r=>[r.key,r])),queue=shown.queue.map(r=>now.get(r.key)||{...r,gone:true}),kept=new Set(queue.map(r=>r.key))
 const lead=now.get(shown.lead.key)||(m.all.includes(shown.lead)||shown.lead.key===m.lead.key?m.lead:m.all.find(r=>!kept.has(r.key))||(kept.has(m.lead.key)?fallback():m.lead))
 // The footer counts stay with the held rows, so the footer keeps its lines until the list refreshes.
 return{...m,lead,queue,left:shown.left,changed:lead.key!==m.lead.key||!same(queue,m.queue)||queue.some(r=>r.gone)}
}
const URGENT='high priority, or due by today'
const urgentCount=()=>guard(()=>S.tasks?.counts?.({})?.urgent,null)??window.getTodoSummary?.().urgent??0
function badges(){
 const urgent=urgentCount(),due=/** @type {any} */(window).f08?.dueCount?.()??window.getDueCardsCount?.()??0
 for(const[id,n,text]of /** @type {[string,number,string][]} */([['v8NavBadgeTodos',urgent,plural(urgent,'urgent task')+': '+URGENT],['v8NavBadgeReview',due,plural(due,'flashcard')+' due']])){
  const el=document.getElementById(id);if(!el)continue
  el.style.display=n?'':'none';el.textContent=String(n);el.title=text;el.setAttribute('role','img');el.setAttribute('aria-label',text)
  // The button's own label hides the badge from screen readers, so it carries the count too.
  const button=el.closest('button'),name=button?.querySelector('.v8-nav-label')?.textContent.trim()
  if(name)button.setAttribute('aria-label',n?name+', '+text:name)
 }
}
function draw(){
 queued=false
 if(!ready)return
 guard(badges)
 if(!visible()){late=true;return}
 if(pressed){late=true;return}
 late=false
 const m=shown=hold(model());force=false
 const hour=new Date().getHours()
 put('date',esc(new Date().toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'})))
 put('hello',hour<5?'Good night':hour<12?'Good morning':hour<17?'Good afternoon':'Good evening')
 // A first visit shows only the start button, setup and the capture field.
 host.classList.toggle('fresh',m.lead.kind==='new'&&!m.live&&!m.queue.length&&!S.sessions.list().length&&!P.hasTimetable())
 drawHero(m);drawQueue(m)
 for(const fn of [()=>drawFacts(m),drawSince,()=>drawPlan(m),drawGoal,drawTrends,drawSetup])guard(fn)
}
const refresh=()=>{if(!queued){queued=true;queueMicrotask(()=>guard(draw))}}
const now=()=>{force=true;pressed=false;queued=true;draw()}

// ---------- Actions ----------

const find=el=>{const id=el?.closest('[data-id]')?.dataset.id;return id?shown?.queue.find(r=>r.key===id):shown?.lead}
const focusStart=()=>/** @type {HTMLElement} */(part('main').querySelector('.f01-go button')||hero).focus({preventScroll:true})
const recordName=r=>['task','topic','exam'].includes(r.kind)?'"'+r.title+'"':r.kind==='class'?r.title+' check-in':r.kind==='cards'?'Flashcards':r.title
// The strip draws the running timer a moment after the start. Its Pause button takes the focus.
function focusTimer(waits=[0,60,200]){
 const el=/** @type {HTMLElement|null} */(part('clock').querySelector('[data-f04-do="toggle"]'))
 if(el?.getClientRects().length)return el.focus({preventScroll:true})
 if(waits.length===3)queueMicrotask(()=>focusTimer(waits.slice(1)));else if(waits.length)setTimeout(()=>focusTimer(waits.slice(1)),waits[0])
}
// Tab past either end of a popover returns to the control that opened it.
const tabOut=(box,close)=>box.addEventListener('keydown',e=>{
 if(e.key!=='Tab')return
 const list=[...box.querySelectorAll('button,input')].filter(x=>x.getClientRects().length)
 if(document.activeElement!==(e.shiftKey?list[0]:list.at(-1)))return
 e.preventDefault();/** @type {HTMLElement} */(document.activeElement).blur?.();close()
})
function begin(r,extra={}){
 if(!r?.start)return false
 const{minutes,...refs}=r.start,usual=['subject','free'].includes(r.kind)&&!r.fitted&&!r.exact,o={...refs,...(usual?{}:{minutes}),...extra}
 if(!S.session){window.v8StartSession(S.subjects.get(refs.subjectId)?.code||'Other',o.minutes??null,true);return true}
 const ok=S.session.start({...o,origin:r.key,reason:r.reasons?.[0]?.text||'',toast:false})
 if(ok){now();focusTimer();if(hero.getBoundingClientRect().top<0)hero.scrollIntoView({block:'start',behavior:studyReduced()?'auto':'smooth'})}
 return!!ok
}
// The first action that can run a timer, for links that say Start.
const startable=()=>{const m=model();return[m.lead,...m.all].find(r=>r?.start&&(r.kind!=='task'||isStudy(taskOf(r))))||fallback()}
const focusRow=key=>/** @type {HTMLElement|null} */(list.querySelector('[data-id="'+CSS.escape(key)+'"] .f01-verb .fx-btn'))?.focus({preventScroll:true})
const later=r=>{S.undo.run(recordName(r)+' hidden for today',()=>{for(const key of r.keys||[r.key])S.today.notNow(key)});now()}
const choose=key=>{S.today.pick(key);now();focusStart()}
function reorder(id,to){
 const order=shown.queue.map(r=>r.key).filter(k=>k!==id);order.splice(to,0,id)
 // Rows above the moved one are pinned too, so it lands where it was dropped.
 const keys=[shown.lead.key,...order.slice(0,to+1)].filter(k=>PINNABLE.test(k))
 S.undo.run(recordName(shown.queue.find(r=>r.key===id))+' moved to place '+(to+1)+' of '+shown.queue.length+' in Up next',()=>keys.forEach((k,i)=>S.today.pin(k,i)));now()
}
ui.reorder(list,{onMove:reorder})
const place=(r,by)=>{const i=shown.queue.indexOf(r)+by;reorder(r.key,i);/** @type {HTMLElement|null} */(list.children[i])?.focus({preventScroll:true})}
const EXTRA=/^(Not today|Start focus|Mark done|Reopen|Pin to top|Unpin|Move (up|down|to top)|Start|Start studying|Start \d+ min)$/
function more(el,r){
 const t=taskOf(r),i=shown.queue.indexOf(r),kind=r.kind==='class'?'block':r.kind,own=r.kind==='cards'||r.keys?.length>1?[]:S.actions.for(kind,kind==='block'?r.key.slice(r.key.indexOf(':')+1):r.id).filter(x=>!EXTRA.test(x.label))
 anchorIn=true
 ui.menu(el,[t&&isStudy(t)&&!live()&&{label:'Start '+span(r.minutes),run:()=>begin(r)},!['class','cards'].includes(r.kind)&&!live()&&{label:'Do this first',run:()=>choose(r.key)},{label:'Not now',detail:'N',run:()=>later(r)},
  i>0&&{label:'Move up',run:()=>place(r,-1)},i<shown.queue.length-1&&{label:'Move down',run:()=>place(r,1)},...own],'Actions for '+r.title)
}
function change(el){
 const l=live(),items=subjects(),go=id=>l?S.session.switchTo({subjectId:id}):choose('subject:'+id)
 if(!items.length&&!l)return void addOne()
 const week=today()
 ui.menu(el,[...items.map(x=>{const p=S.targets.pace(week,x.id);return{label:x.code+(x.name?' · '+x.name:''),detail:p.targetSec?ui.hours(p.doneSec)+' of '+ui.hours(p.targetSec):'',disabled:l?.subjectId===x.id&&l.taskId==null,run:()=>go(x.id)}}),{label:'Free study',run:()=>go('s-other')},{label:'Add a subject',run:addOne}],'Choose a subject')
}
const addOne=async()=>{const x=await ui.addSubject();if(x)now()}
function why(el){
 ui.popover(el,(box,close)=>{
  tabOut(box,close)
  const on=tiers();box.classList.add('f01-pop')
  box.innerHTML='<h3>Why this order</h3><p>The first match comes first. Anything you pick or move stays on top for today.</p><ol>'+TIERS.map(([id,name,text])=>'<li><label><input type="checkbox" data-tier="'+id+'"'+(on[id]?' checked':'')+'><span><strong>'+name+'</strong><small>'+text+'</small></span></label></li>').join('')+'</ol>'
  box.addEventListener('change',e=>{const input=/** @type {HTMLInputElement} */(e.target);S.settings.set('todayTiers',{...tiers(),[input.dataset.tier]:input.checked},'"'+TIERS.find(x=>x[0]===input.dataset.tier)[1]+'" turned '+(input.checked?'on':'off')+' in suggestions');now()})
 },{label:'Why this order'})
}
function sessions(el,date){
 const rows=S.sessions.list({from:date,to:date})
 ui.popover(el,(box,close)=>{
  tabOut(box,close)
  box.classList.add('f01-pop')
  box.innerHTML='<h3>'+esc(ui.date(date))+'</h3>'+(rows.length?'<p>'+ui.hours(rows.reduce((n,r)=>n+r.durationSec,0))+' in '+plural(counted({from:date,to:date}),'session')+'</p><ul>'+rows.map(r=>'<li><button type="button" data-open="session:'+esc(r.id)+'"><span class="fx-num">'+esc(P.clock(minuteOf(r.start)))+'</span><span>'+esc(r.subjectId==='s-other'?'Free study':r.subject)+'</span>'+(r.source==='log'?K.badge('Logged'):'')+'<span class="fx-num">'+ui.hours(r.durationSec)+'</span></button></li>').join('')+'</ul>':'<p>No study recorded.</p>')+(S.logbook?.open?'<button type="button" class="fx-btn small" data-log>Log time</button>':'')
  box.addEventListener('click',e=>{const t=/** @type {HTMLElement} */(e.target);if(t.closest('[data-open]'))close(false);if(t.closest('[data-log]')){close();S.logbook.open({date})}})
 },{label:'Sessions on '+ui.date(date)})
}
function streak(el){
 ui.popover(el,(box,close)=>{
  const s=S.streak(),min=+settings.streakMinMinutes||''
  box.classList.add('f01-pop')
  box.innerHTML='<h3>'+plural(s.current,'day')+' in a row</h3><p>Best '+plural(s.longest,'day')+'. A day counts when you '+(min?'study for '+min+' min':'reach your daily goal')+'. Rest days neither add nor break it.</p><label class="f01-min">Count a day from<input class="fx-input" type="number" min="1" max="600" inputmode="numeric" placeholder="Goal" value="'+min+'"><span>min</span></label><small>Leave it empty to use your daily goal.</small><small class="st-error" role="alert"></small>'
  const input=box.querySelector('input'),save=()=>{
   const n=input.value.trim()===''?undefined:Math.round(+input.value)
   if(input.validity.badInput||n!=null&&!(n>=1&&n<=600)){box.querySelector('.st-error').textContent='Use 1 to 600 min, or leave it empty.';return false}
   box.querySelector('.st-error').textContent=''
   if((n||0)!==(+settings.streakMinMinutes||0)){
    const out=S.settings.set('streakMinMinutes',n,n?'Streak counts days from '+n+' min':'Streak uses your daily goal again')
    if(out.problem){box.querySelector('.st-error').textContent='Not saved. This browser has no storage left.';return false}
    window.updateStreak?.();refresh()
   }
   return true
  }
  input.addEventListener('change',save)
  input.addEventListener('keydown',e=>{if(['Enter','Tab'].includes(e.key)){e.preventDefault();if(save())close()}})
 },{label:'Streak'})
}
function pasteList(){
 const text=/** @type {HTMLTextAreaElement} */(part('setup').querySelector('[data-paste]')),found=/** @type {HTMLTextAreaElement|null} */(document.getElementById('subjectPasteText'))
 if(!text.value.trim())return text.focus()
 // Setup reads the list from its own field, which exists only while Setup is drawn.
 const field=found||Object.assign(document.createElement('textarea'),{id:'subjectPasteText',hidden:true})
 if(!found)document.body.append(field)
 field.value=text.value
 try{window.applySubjectPaste()}finally{if(!found)field.remove()}
}
// These counts cover every list, so the page opens on all of them.
const tasksBy=name=>{S.open({feature:'todos'});window.setTodoKind?.('all');if(S.tasks?.filter)S.tasks.filter(name);else window.v7SetFilter?.(name)}
const GO={overdue:()=>tasksBy('overdue'),duetoday:()=>tasksBy('duetoday'),pinned:()=>tasksBy('all'),urgent:()=>tasksBy('urgent'),exams:()=>S.open({feature:'exams'}),behind:()=>S.open({feature:'analytics'})}
const checkIn=date=>S.attendance?.openCheckIn?S.attendance.openCheckIn(date):S.open({feature:'attendance'})
/** @type {Record<string,(r:any,el:HTMLElement,arg?:string)=>any>} */
const DO={
 start:r=>begin(r),quick:r=>begin(r,{minutes:25}),free:()=>begin(freeRow()),switch:r=>S.session.switchTo({subjectId:r.start.subjectId,taskId:r.start.taskId??null}),
 done:(r,el)=>{const row=!!el.closest('.f01-row');window.setTodoDone(r.id,true);pressed=false;draw();row?focusRow(r.key):focusStart()},undone:r=>{window.setTodoDone(r.id,false);pressed=false;draw();focusRow(r.key)},
 checkin:()=>checkIn(today()),review:()=>window.v7OpenReviewQueue(),missed:(_,el)=>checkIn(el.dataset.date),
 change:(_,el)=>{anchorIn=false;change(el)},unpick:()=>choose(null),later:r=>{later(r);focusStart()},
 use:(_,el)=>{const key=el.dataset.block;S.undo.run('Back to your schedule',()=>{S.today.pick(null);if(ranked().rows[0]?.key!==key)S.today.pick(key)},{toast:false});now();focusStart()},
 why:(_,el)=>{anchorIn=false;why(el)},fresh:()=>{now();focusStart()},unorder:()=>{S.undo.run('Up next is back in the suggested order',()=>{for(const p of S.today.get().pins)S.today.unpin(p.id)});now()},
 more:(r,el)=>more(el,r),go:(_,el,name)=>GO[name](),
 timer:()=>S.open({feature:'timer'}),focus:()=>S.session.openFocus(),daily:()=>S.logbook.daily(),tomorrow:()=>S.open({feature:'schedule',date:P.addDays(today(),1)}),
 replan:()=>S.open({feature:'schedule',action:'plan'}),timetable:()=>S.open({feature:'schedule',action:'add'}),
 goal:(_,el)=>S.setup?.goal?S.setup.goal(el):window.editDeskGoal(),sessions:(_,el)=>{anchorIn=false;sessions(el,el.dataset.date)},streak:(_,el)=>{anchorIn=false;streak(el)},
 target:(_,el)=>{const id=el.dataset.subject;if(S.setup?.focusTarget)S.setup.focusTarget(id);else S.open({feature:'settings',action:id?'subjects':'weeklyTarget'})},
 log:()=>S.logbook.open(),subjects:()=>window.openSubjects(),paste:pasteList,addone:addOne,skipsetup:()=>S.settings.set('setup',{...settings.setup,skipped:true},'Term setup skipped')
}
K.on(host,'click','[data-do]',el=>{const[name,arg]=el.dataset.do.split(':');DO[name]?.(find(el),el,arg)})
host.addEventListener('pointerdown',()=>{pressed=true})
for(const type of ['pointerup','pointercancel'])addEventListener(type,()=>{if(pressed)setTimeout(()=>{pressed=false;if(late)refresh()})})
queueBox.addEventListener('focusout',()=>setTimeout(()=>{if(shown?.changed&&!busy())refresh()}))
// A finished or closed session redraws the clock, so the focus moves to the next control.
part('clock').addEventListener('click',e=>{
 const name=e.target instanceof Element&&e.target.closest('[data-f04-do]')?.getAttribute('data-f04-do')
 if(['finish','endat','dismiss'].includes(name))setTimeout(()=>{refresh();queueMicrotask(()=>{const star=name!=='dismiss'&&part('clock').querySelector('.f04-stars button');if(star instanceof HTMLElement)star.focus({preventScroll:true});else focusStart()})})
})

// ---------- Keys and commands ----------

S.keys.register({key:'Enter',scope:'today',label:'Start the suggestion',when:()=>document.activeElement===hero&&!live(),run:()=>/** @type {HTMLElement|null} */(part('main').querySelector('.f01-go button'))?.click()})
const rowNow=()=>{const el=document.activeElement?.closest('.f01-row:not(.gone)');return el&&list.contains(el)?el:null}
S.keys.register({key:'n',scope:'today',label:'Hide the row for today',when:()=>!!rowNow(),run:()=>{const el=rowNow(),i=[...list.children].indexOf(el);later(find(el));/** @type {HTMLElement|null} */(list.children[Math.min(i,list.children.length-1)])?.focus({preventScroll:true})}})
const command=(id,title,words,run)=>S.commands.register({id:'f01-'+id,title,words,run})
command('start','Start the suggestion','start next now study',()=>window.v8StartNow())
command('change','Change today’s subject','pick subject different',()=>window.v8PickDifferent())
command('why','Why this order','suggestions tiers today',()=>{jump('today');now();why(queueBox.querySelector('[data-do="why"]'))})

// ---------- Names older code calls ----------

function rank(){
 for(const[box,read]of /** @type {[any,()=>any][]} */([[window.v7,()=>({subject:topCode()})],[window.v8,topCode]]))
  if(box&&!Object.getOwnPropertyDescriptor(box,'_currentTop')?.get)Object.defineProperty(box,'_currentTop',{configurable:true,enumerable:false,get:()=>guard(read,null),set(){}})
}
const topCode=()=>{const r=ranked().rows.find(x=>x.subjectId&&x.subjectId!=='s-other');return S.subjects.get(r?.subjectId)?.code||firstSubject()}
const tips=document.getElementById('captureTips')
// The exact forms the capture field reads. A full line fills the field with one press.
function deskTips(){
 if(!tips)return
 const code=subjects()[0]?.code,use=code||'CODE'
 const line=text=>code||!text.includes('CODE')?K.chip(text,{tone:'tall',attrs:{'data-example':text}}):'<code>'+esc(text)+'</code>',codes=list=>list.map(x=>'<code>'+esc(x)+'</code>').join(' ')
 const row=(name,html,note='')=>'<div><dt>'+name+'</dt><dd>'+html+(note?'<small>'+esc(note)+'</small>':'')+'</dd></div>'
 tips.innerHTML='<dl class="f01-help">'+
  row('Task',line('todo: Read chapter 2 '+use+' due fri !high 90m'),'The subject code can come first or anywhere. Words in "quotes" stay in the name.')+
  row('Date',codes(['due fri','friday','next monday','today','tomorrow','25 dec','25/12','no date']),'A weekday means the next one, and today counts. Next monday is in the week after this one.')+
  row('Priority',codes(['!low','!medium','!high','!urgent']))+
  row('Time',codes(['90m','1h 30m','at 17:00']),'A length is how long it takes. A time is when it is due.')+
  row('Repeat',codes(['every day','every weekday','every mon, wed']))+
  row('Timer',line('start '+use+' 25'),'1 to 180 minutes.')+
  row('Log time',line('log '+use+' 40m'),'Add yesterday or 18:00 when it was earlier.')+
  row('Flashcard',line('card '+use+' | Question | Answer'))+
  '</dl><p class="fx-note">What you leave out: no date, Medium priority and no subject.'+(code?'':' Add a subject to use its code.')+'</p>'
}
tips?.addEventListener('click',e=>{
 const value=e.target instanceof Element&&e.target.closest('[data-example]')?.getAttribute('data-example');if(!value)return
 const input=/** @type {HTMLInputElement} */(document.getElementById('v8CaptureInput'))
 input.value=value;input.dispatchEvent(new Event('input'));input.focus();captureHelp(false)
})
capture?.addEventListener('keydown',(/** @type {KeyboardEvent} */e)=>{
 if(e.key!=='Escape'||tips.hidden||!(e.target instanceof Element)||e.target.id==='v8CaptureInput')return
 e.preventDefault();e.stopPropagation();captureHelp(false);/** @type {HTMLElement|null} */(capture.querySelector('[aria-controls="captureTips"]'))?.focus()
})
// Beside the name and the defaults, the preview lists what was read from the line. A plain "high" or "urgent" is offered as a priority, as search does.
const previewBox=document.getElementById('v8CapturePreview')
if(previewBox)new MutationObserver(()=>{
 if(!previewBox.textContent||previewBox.querySelector('.f01-read'))return
 const input=/** @type {HTMLInputElement} */(document.getElementById('v8CaptureInput')),reading=S.capture.read(input.value)[0],read=reading?.chips.filter(c=>c.state!=='unclear').map(c=>c.text)||[]
 if(!read.length&&!reading?.offer)return
 const el=document.createElement('small');el.className='f01-read';el.textContent=read.length?'Read as '+read.join(' · '):'';previewBox.append(el)
 if(reading.offer)el.insertAdjacentHTML('beforeend',K.chip(reading.offer.text,{attrs:{'data-offer':reading.offer.value}}))
}).observe(previewBox,{childList:true})
// The preview shows only while the field has the focus, so a press on the offer leaves it there.
previewBox?.addEventListener('mousedown',e=>{if(e.target instanceof Element&&e.target.closest('[data-offer]'))e.preventDefault()})
previewBox?.addEventListener('click',e=>{
 if(!(e.target instanceof Element)||!e.target.closest('[data-offer]'))return
 const input=/** @type {HTMLInputElement} */(document.getElementById('v8CaptureInput')),{text,offer}=S.capture.read(input.value)[0]||{};if(!offer)return
 const at=input.value.lastIndexOf(text),line=offer.from==null?text+' !'+offer.value:text.slice(0,offer.from)+'!'+offer.value+text.slice(offer.to)
 input.value=input.value.slice(0,at)+line;input.dispatchEvent(new Event('input'));input.focus()
})
const oldGoal=window.updateDailyGoalProgress
Object.assign(window,{
 v8Render:refresh,v8RenderProgress:refresh,updateDesk:refresh,deskInit:deskTips,
 updateDailyGoalProgress(){oldGoal?.();refresh()},
 v8StartNow(){jump('today');now();if(live())return hero.focus();begin(startable())},
 v8Quick25(){jump('today');now();if(live())return hero.focus();begin(startable(),{minutes:25})},
 v8PickDifferent(){if(!visible())jump('today');now();const el=part('main').querySelector('[data-do="change"]');if(el)change(el);else addOne()}
})
S.home={refresh,rank,start:()=>window.v8StartNow()}
// Undo of a first change removes the stored key, so the copy in memory goes too.
S.on('settings_v4',()=>{const kept=S.read('settings_v4',{});for(const key of ['todayTiers','streakMinMinutes'])if(!(key in kept))delete settings[key]})
S.on(null,refresh);S.onRefresh([...window.studyKeys],refresh);S.tick(refresh);S.session?.on?.(refresh)
S.on('study_subjects_v1',deskTips)
document.addEventListener('studyview',()=>{if(visible()){force=true;refresh()}})
// The stored timetable and settings are read while the page loads, so the first drawing waits.
const open=()=>setTimeout(()=>{ready=true;refresh()},0)
if(document.readyState==='complete')open();else addEventListener('load',open)
rank();deskTips()
})()
