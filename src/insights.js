// F09 Analytics. Pace first, a catch-up draft when a subject is behind, then charts as evidence.
// Measured time comes from Study.sessions and pace from Study.targets.
;(()=>{
const S=Study,K=S.kit,ui=S.ui,P=S.planner,T=S.targets,esc=ui.esc,hours=ui.hours
/** @type {any} */
const L=S.sessions
const host=S.host('F09')
if(!host)return
const DEADLINES='studypro_v7_deadlines',GOALS='weeklyGoals_v1',DAY_MIN=1440
const add=P.addDays,dayOf=S.sessions.day,endOf=S.sessions.end
const pad=n=>String(n).padStart(2,'0')
const shortDay=key=>ui.date(key,{weekday:'short'})
const dayName=key=>ui.date(key)
// Times read as 24-hour HH:MM, like the planner. Axis ticks show the hour alone.
const clock=P.clock
const span=(a,b)=>clock(a%DAY_MIN)+'–'+clock(b%DAY_MIN)
const hourLabel=h=>clock(h*60)
const hourTick=h=>pad(h%24)
const timeOf=ms=>{const d=new Date(ms);return clock(d.getHours()*60+d.getMinutes())}
const sum=list=>list.reduce((n,s)=>n+s.durationSec,0)
// A run that changed subject or crossed midnight has several rows, and it counts as one session.
const runsIn=list=>new Set(list.map(s=>s.groupId||s.id)).size
const counted=list=>{const n=runsIn(list);return ui.plural(n,'session')+(list.length>n?' in '+list.length+' entries':'')}
// The start keeps its own date. A row counts on the day it ends, which is named when it differs.
const startDay=s=>localDate(new Date(s.start))
const began=s=>dayName(startDay(s))+', '+timeOf(s.start)+(startDay(s)===dayOf(s)?'':', counted on '+dayName(dayOf(s)))
const names=list=>list.length>2?list.slice(0,2).join(', ')+' and '+(list.length-2)+' more':list.join(' and ')
const range=(from,n=7)=>Array.from({length:n},(_,i)=>add(from,i))
const phone=()=>matchMedia('(max-width:760px)').matches

// ---------- View state ----------

const view={measure:'hours',open:new Set(),all:false,week:null,habit:null,groups:{week:true,habits:true,goals:true},pastDeadlines:false,slip:''}
// Edits to the draft live until it is accepted or the week changes.
const draft={week:'',edits:{},dropped:new Set(),note:''}

// ---------- Data ----------

const current=()=>{
 const today=localDate(),week=S.week()
 const list=L.list({from:week.from,to:today}),target=T.week(today),parts=S.subjects.list().reduce((n,x)=>n+T.week(today,x.id).hours,0)
 // An override can ask for more or less than the subjects do together.
 return{today,week,list,runs:L.count({from:week.from,to:today}),pace:T.pace(today),target,parts,apart:target.source==='override'&&target.hours>0&&Math.abs(target.hours-parts)>=.5}
}
function subjectRows(c){
 const done={}
 for(const s of c.list)done[s.subjectId]=(done[s.subjectId]||0)+s.durationSec
 const known=S.subjects.list({archived:true,other:true}).filter(x=>(!x.archived&&!x.reserved)||done[x.id])
 const rank={behind:0,on:1,ahead:2,done:3,none:4}
 return known.map(x=>{
  // An archived subject keeps its time, and its target no longer applies, as in the weekly target.
  const pace=x.reserved||x.archived?{doneSec:done[x.id]||0,targetSec:0,expectedSec:0,gapSec:0,dueTonightSec:0,status:'none'}:T.pace(c.today,x.id)
  return{x,pace}
 }).sort((a,b)=>rank[a.pace.status]-rank[b.pace.status]||b.pace.gapSec-a.pace.gapSec||b.pace.doneSec-a.pace.doneSec||a.x.code.localeCompare(b.x.code))
}
const statusText=p=>p.status==='behind'?'Behind by '+hours(p.gapSec):p.status==='ahead'?'Ahead by '+hours(-p.gapSec):p.status==='done'?'Done · '+hours(p.doneSec)+' of '+hours(p.targetSec):p.status==='on'?'On pace · '+hours(p.doneSec)+' of '+hours(p.targetSec):'No target set'
const tone=status=>status==='behind'?'warn':status==='none'?'':'good'
function headline(c,rows){
 const p=c.pace,behind=rows.filter(r=>r.pace.status==='behind'),worst=behind[0]
 const tail=worst?' '+worst.x.code+' is furthest behind, by '+hours(worst.pace.gapSec)+'.':''
 if(p.status==='none')return hours(p.doneSec)+' studied this week.'
 if(p.status==='behind'&&c.apart&&!worst)return hours(p.gapSec)+' behind your '+hours(p.targetSec)+' override.'+(rows.some(r=>r.pace.targetSec)?' No subject is behind its own target.':'')
 if(p.status==='behind')return hours(p.gapSec)+' behind pace.'+tail
 const lead=p.status==='done'?'Weekly target reached.':p.status==='ahead'?hours(-p.gapSec)+' ahead of pace.':'On pace this week.'
 return lead+(worst?' '+worst.x.code+' is behind by '+hours(worst.pace.gapSec)+'.':'')
}
const planned=date=>P.on(date).blocks.filter(P.studies)
// Totals add every planned block, so time that two blocks share is named beside them.
const plannedText=load=>hours(load.sum*60)+(load.overlap?' ('+hours(load.overlap*60)+' overlaps)':'')

// ---------- Catch-up draft ----------

const behindKey=(id,week)=>'behind:'+id+':'+week
function catchUp(c,rows){
 if(draft.week!==c.week.from)Object.assign(draft,{week:c.week.from,edits:{},dropped:new Set(),note:''})
 const behind=rows.filter(r=>r.pace.status==='behind'&&!S.links.dismissed(behindKey(r.x.id,c.week.from)))
 const out={behind,blocks:[],unplaced:{},covered:[],none:!P.hasTimetable()}
 if(!behind.length||out.none||settings.hideCatchUp)return out
 const now=new Date(),m=now.getHours()*60+now.getMinutes(),items=[]
 for(const{x,pace}of behind){
  // Study still planned this week counts toward the gap. A running block adds the time it has left, as in Schedule.
  const set=range(c.today,8).filter(d=>d<=c.week.to).flatMap(planned).filter(b=>b.subjectId===x.id).reduce((n,b)=>n+Math.max(0,b.end-(b.date>c.today?b.start:Math.max(b.start,m))),0)
  let need=Math.round(pace.gapSec/60)-set
  if(need<=0){out.covered.push({x,set});continue}
  need=Math.max(30,Math.ceil(need/5)*5)
  for(let i=1;need>0;i++){
   const minutes=need>=90?60:need
   items.push({key:behindKey(x.id,c.week.from)+'#'+i,kind:'subject',ref:x.id,subjectId:x.id,minutes,tier:5,order:[-pace.gapSec,i],reason:x.code+' is '+hours(pace.gapSec)+' behind this week'})
   need-=minutes
  }
 }
 const wanted=items.filter(i=>!draft.dropped.has(i.key)),edited=wanted.filter(i=>draft.edits[i.key]).map(item=>({id:item.key,item,reason:item.reason,...draft.edits[item.key]}))
 const made=P.propose({items:wanted.filter(i=>!draft.edits[i.key]),from:c.today,to:c.week.to,replace:edited})
 out.blocks=[...made.placed,...edited].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.start-b.start)
 for(const{item,why}of made.unplaced){const u=out.unplaced[item.subjectId]??={minutes:0,why};u.minutes+=item.minutes}
 return out
}
function draftSentence(d){
 const by=new Map()
 for(const b of d.blocks)by.set(b.item.subjectId,[...(by.get(b.item.subjectId)||[]),b])
 return[...by].map(([id,list])=>{
  const times=list.map(b=>shortDay(b.date)+' '+span(b.start,b.end))
  return S.subjects.get(id).code+' needs '+hours(list.reduce((n,b)=>n+b.end-b.start,0)*60)+'. '+(times.length>1?times.slice(0,-1).join(', ')+' and '+times.at(-1)+' are free.':times[0]+' is free.')
 }).join(' ')
}
const blockName=b=>S.subjects.get(b.item.subjectId).code+' block, '+dayName(b.date)+', '+span(b.start,b.end)
function blocksHtml(d,c){
 const days=range(c.week.from)
 const strip='<div class="f09-strip" aria-hidden="true">'+days.map(date=>'<div class="'+(date<c.today?'past':'')+'"><small>'+esc(shortDay(date))+'</small>'+d.blocks.filter(b=>b.date===date).map(b=>'<i style="height:'+Math.max(14,Math.min(44,(b.end-b.start)/2))+'px" title="'+esc(S.subjects.get(b.item.subjectId).code+' '+span(b.start,b.end))+'"></i>').join('')+'</div>').join('')+'</div>'
 return strip+'<ul class="fx-list">'+d.blocks.map(b=>'<li class="fx-row f09-draft-row" data-ref="draft:'+esc(b.item.key)+'"><span class="grow"><span class="title">'+esc(S.subjects.get(b.item.subjectId).code+' · '+dayName(b.date)+', '+span(b.start,b.end))+'</span><span class="fx-meta">'+esc(b.reason)+(draft.edits[b.item.key]?' · edited by you':'')+'</span></span>'+
  K.button('Edit',{kind:'quiet',small:true,attrs:{'data-f09':'draft-edit','data-key':b.item.key,'aria-label':'Edit '+blockName(b)}})+K.button('Drop',{kind:'quiet',small:true,attrs:{'data-f09':'draft-drop','data-key':b.item.key,'aria-label':'Drop '+blockName(b)}})+'</li>').join('')+'</ul>'
}
const acceptButton=d=>K.button('Accept '+ui.plural(d.blocks.length,'block'),{kind:'primary',attrs:{'data-f09':'accept'}})
function draftHtml(d,c){
 if(!d.behind.length)return''
 if(settings.hideCatchUp)return'<div class="f09-quiet"><span class="fx-note">Catch-up suggestions are hidden.</span>'+K.button('Show suggestions',{kind:'quiet',small:true,attrs:{'data-f09':'show-suggestions'}})+'</div>'
 if(d.none)return'<div class="f09-catch fx-proposed"><h3>Catch up</h3><p>Add your timetable so the app can find your free hours and suggest study blocks.</p><div class="fx-actions">'+K.button('Add timetable',{attrs:{'data-f09':'schedule'}})+hideButton()+'</div></div>'
 const short=Object.entries(d.unplaced).map(([id,u])=>{const x=S.subjects.get(id);return'<div class="f09-short"><span>'+esc(hours(u.minutes*60)+' of '+x.code+' does not fit this week. '+u.why+'.')+'</span>'+K.button('Lower '+x.code+' target this week',{small:true,attrs:{'data-f09':'lower','data-id':id,'data-min':u.minutes}})+'</div>'}).join('')
 const covered=d.covered.map(v=>'<p class="fx-note">'+esc(v.x.code+' already has '+hours(v.set*60)+' of study planned for the rest of the week.')+'</p>').join('')
 if(!d.blocks.length&&!short&&!covered&&!draft.dropped.size)return''
 const actions='<div class="fx-actions">'+(d.blocks.length?acceptButton(d):'')+(d.blocks.length&&phone()?K.button('Review',{attrs:{'data-f09':'review'}}):'')+(draft.dropped.size?K.button('Restore dropped',{kind:'quiet',attrs:{'data-f09':'restore-drops'}}):'')+K.button('Not now',{kind:'quiet',attrs:{'data-f09':'not-now'}})+hideButton()+'</div>'
 return'<div class="f09-catch fx-proposed"><div class="f09-catch-head"><h3>Catch up</h3>'+K.badge('Suggested','auto')+'</div>'+(d.blocks.length?'<p>'+esc(draftSentence(d))+'</p>':'')+(draft.note?'<p class="fx-warn" role="status">'+esc(draft.note)+'</p>':'')+(d.blocks.length&&!phone()?blocksHtml(d,c):'')+short+covered+actions+'</div>'
}
const hideButton=()=>K.button('Hide suggestions',{kind:'quiet',attrs:{'data-f09':'hide-suggestions'}})

// ---------- Answer panel ----------

const startButton=(x,small=true)=>K.button('Start',{small,iconName:'play',attrs:{'data-f09':'start','data-code':x.code,'aria-label':'Start '+x.code}})
// F10 publishes the log sheet, and it may load after this file.
const logSheet=()=>S.logbook?.open||null
const logButton=(x,small=true)=>logSheet()?K.button('Log time',{small,attrs:{'data-f09':'log',...(x&&{'data-code':x.code})}}):''
const sessionRow=s=>'<li class="fx-row f09-session" data-ref="session:'+esc(s.id)+'"><button type="button" class="f09-link grow" data-open="session:'+esc(s.id)+'"><span class="title">'+esc(s.subject+' · '+hours(s.durationSec))+'</span><span class="fx-meta">'+esc(began(s)+' · '+(s.source==='backfill'?'imported':s.source)+(s.rating?' · rated '+s.rating+' of 5':'')+(s.note?' · '+s.note:''))+'</span></button></li>'
const sessionList=(list,limit,more)=>'<ul class="fx-list">'+list.slice(0,limit).map(sessionRow).join('')+'</ul>'+(more&&list.length>limit?K.button('Show all '+list.length,{kind:'quiet',small:true,attrs:{'data-f09':more}}):'')
function subjectHtml({x,pace},c){
 const open=view.open.has(x.id),mine=c.list.filter(s=>s.subjectId===x.id),week=x.reserved?null:T.week(c.today,x.id)
 const bare=pace.status==='none'
 // Without a target there is nothing to measure against, so the row offers one and shows no bar.
 const gap=bare?x.reserved?'':K.badge(x.archived?'Archived':'No target set')+(x.archived?'':K.button('Set target',{kind:'quiet',small:true,attrs:{'data-f09':'targets','data-id':x.id,'aria-label':'Set target for '+x.code}})):'<button type="button" class="f09-gap fx-badge '+tone(pace.status)+'" data-f09="formula" data-id="'+esc(x.id)+'">'+esc(statusText(pace))+'</button>'
 return'<li class="f09-subject" data-status="'+pace.status+'"><div class="f09-subject-line"><button type="button" class="f09-expand" data-f09="expand" data-id="'+esc(x.id)+'" aria-expanded="'+open+'"><i class="f09-dot" style="background:'+esc(x.color)+'"></i><span class="title">'+esc(x.code)+'</span><span class="fx-meta">'+esc(pace.targetSec?hours(pace.doneSec)+' done · '+hours(pace.expectedSec)+' due by now':hours(pace.doneSec)+' done')+'</span></button>'+gap+(x.archived?'':startButton(x))+'</div>'+
  (bare?'':K.meter({value:pace.doneSec,target:pace.expectedSec||0,max:Math.max(pace.targetSec,pace.doneSec,1),label:x.code+': '+hours(pace.doneSec)+' done, '+hours(pace.expectedSec)+' expected by now, target '+hours(pace.targetSec),color:pace.status==='behind'?'var(--warm)':''}))+
  (open?'<div class="f09-detail">'+(week?.source==='this-week'?'<div class="f09-quiet"><span class="fx-note">'+esc('Target changed for this week from '+hours(week.base*3600)+' to '+hours(week.hours*3600)+'.')+'</span>'+K.button('Restore',{kind:'quiet',small:true,attrs:{'data-f09':'restore-target','data-id':x.id,'aria-label':'Restore '+x.code+' target'}})+'</div>':'')+
   (mine.length?sessionList(mine,500,''):'<p class="fx-note">'+esc('No '+x.code+' sessions this week.')+'</p>')+'<div class="fx-actions">'+logButton(x)+'</div></div>':'')+'</li>'
}
function answerHtml(c,rows){
 const p=c.pace,any=S.sessions.list().length
 if(!any){
  const first=rows.find(r=>!r.x.reserved)?.x||S.subjects.byCode('Other')
  return K.panel('<h3 class="f09-sentence">Start one session to see your week</h3><p class="fx-note">Pace, charts and best hours fill in from the sessions you finish.</p><div class="fx-actions">'+K.button(first.code==='Other'?'Start a session':'Start '+first.code,{kind:'primary',iconName:'play',attrs:{'data-f09':'start','data-code':first.code}})+logButton(null,false)+(p.targetSec?'':K.button('Set weekly targets',{attrs:{'data-f09':'targets'}}))+'</div>',{cls:'f09-answer'})
 }
 const source=c.target.source
 const facts=p.targetSec?'<p class="f09-facts"><button type="button" class="f09-link" data-f09="week-all">'+esc(hours(p.doneSec)+' done')+'</button> of <button type="button" class="f09-link" data-f09="targets" title="'+esc(source==='override'?'Your weekly override':source==='this-week'?'Includes changes for this week':'Sum of subject targets')+'">'+esc(hours(p.targetSec))+(source==='override'?' (your override)':'')+'</button> · <button type="button" class="f09-link" data-f09="formula">'+esc(hours(p.expectedSec)+' expected by now')+'</button>'+(p.dueTonightSec?' · <span class="f09-nowrap">'+esc(hours(p.dueTonightSec)+' due tonight')+'</span>':'')+'</p>'+
  K.meter({value:p.doneSec,target:p.expectedSec,max:Math.max(p.targetSec,p.doneSec),label:'This week: '+hours(p.doneSec)+' done of '+hours(p.targetSec)+', '+hours(p.expectedSec)+' expected by now'})+
  (c.apart?'<div class="f09-quiet f09-apart"><span class="fx-note">'+esc('Your override is '+hours(p.targetSec)+', subjects add to '+hours(c.parts*3600)+'. The total follows the override, and each subject follows its own target.')+'</span>'+K.button('Change weekly target',{small:true,attrs:{'data-f09':'targets'}})+'</div>':''):
  '<div class="f09-quiet"><span class="fx-note">Without weekly targets there is no gap to measure.</span>'+K.button('Set weekly targets',{small:true,attrs:{'data-f09':'targets'}})+'</div>'
 return K.panel('<h3 class="f09-sentence">'+esc(headline(c,rows))+'</h3>'+facts+draftHtml(catchUp(c,rows),c)+'<ul class="f09-subjects" aria-label="Subjects this week">'+rows.map(r=>subjectHtml(r,c)).join('')+'</ul>',{cls:'f09-answer'})
}

// ---------- Charts ----------

// Bars are buttons in one row. Arrow keys move along it and Enter filters the list below.
function bars(name,items,selected,label){
 const top=Math.max(1e-9,...items.map(x=>Math.max(x.value,x.plan||0,x.goal||0)))
 const focus=items.some(x=>x.id===selected)?selected:(items.find(x=>x.now)||items[0]).id
 return'<div class="f09-bars f09-bars-'+name+'" role="group" aria-label="'+esc(label)+'">'+items.map(x=>'<button type="button" data-f09="bar" data-chart="'+name+'" data-id="'+esc(x.id)+'" tabindex="'+(x.id===focus?0:-1)+'" aria-pressed="'+(x.id===selected)+'" aria-label="'+esc(x.label)+'" title="'+esc(x.label)+'"'+(x.now?' class="now"':'')+'><span class="f09-value">'+esc(x.text||'')+'</span><span class="f09-track">'+
  (x.plan?'<i class="plan" style="height:'+(x.plan/top*100).toFixed(1)+'%"></i>':'')+'<i style="height:'+(x.value/top*100).toFixed(1)+'%"></i>'+(x.goal?'<b style="bottom:'+(x.goal/top*100).toFixed(1)+'%"></b>':'')+'</span><span class="f09-tick">'+esc(x.tick)+'</span></button>').join('')+'</div>'
}
const table=(key,head,rows)=>'<details data-key="'+key+'"><summary>Show as table</summary><div class="f09-table" data-scroll="'+key+'" tabindex="0" role="region" aria-label="Table"><table><thead><tr>'+head.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((v,i)=>i?'<td>'+esc(v)+'</td>':'<th scope="row">'+esc(v)+'</th>').join('')+'</tr>').join('')+'</tbody></table></div></details>'
// An empty chart area says why it is empty and offers the one step that fills it.
const blank=(text,action='')=>'<div class="f09-blank"><p>'+esc(text)+'</p>'+(action?'<div class="fx-actions">'+action+'</div>':'')+'</div>'
const figure=(title,sentence,body,actions='')=>'<section class="f09-figure"><header><h4>'+esc(title)+'</h4>'+actions+'</header><p class="f09-says">'+esc(sentence)+'</p>'+body+'</section>'
const group=(id,title,html)=>'<details class="f09-group fx-panel" data-key="f09-'+id+'" data-group="'+id+'"'+(view.groups[id]?' open':'')+'><summary><h3>'+esc(title)+'</h3></summary><div class="f09-pair">'+html+'</div></details>'

const doneTasks=(from,to)=>todos.filter(t=>t.completed&&t.completedAt&&localDate(new Date(t.completedAt))>=from&&localDate(new Date(t.completedAt))<=to)
function weekGroup(c){
 const days=range(c.week.from),measure=view.measure
 const byDay={};for(const s of c.list)(byDay[dayOf(s)]??=[]).push(s)
 const data=days.map(date=>{
  const list=byDay[date]||[],n=runsIn(list),sec=sum(list),load=P.load(date),plan=load.sum*60,tasks=doneTasks(date,date).length
  const value=measure==='hours'?sec:measure==='sessions'?n:tasks
  return{date,n,sec,load,plan,tasks,value,id:date,now:date===c.today,tick:shortDay(date),goal:measure==='hours'?T.day(date)*3600:0,
   ...(measure==='hours'&&{plan}),text:value?measure==='hours'?hours(value):String(value):'',
   label:dayName(date)+': '+hours(sec)+' studied, '+ui.plural(n,'session')+', '+ui.plural(tasks,'task')+' done'+(plan?', '+hours(plan)+' planned'+(load.overlap?', '+hours(load.overlap*60)+' of it overlapping':''):'')}
 })
 const total=sum(c.list),lastFrom=add(c.week.from,-7),lastTo=add(c.today,-7),before=S.sessions.list({from:lastFrom,to:lastTo}),was=sum(before)
 const elapsed=c.today===c.week.from?shortDay(lastFrom):shortDay(lastFrom)+' to '+shortDay(lastTo)
 const says=!total&&!was?'No study time on these days this week or last week.':!was?hours(total)+' this week. Nothing was recorded '+elapsed+' last week.':
  hours(total)+' this week, '+(Math.abs(total-was)<60?'the same as':hours(Math.abs(total-was))+(total>was?' more than':' less than'))+' '+elapsed+' last week.'
 const empty=data.every(d=>!d.value&&!d.plan)
 const seg=K.seg('measure',[{id:'hours',label:'Hours'},{id:'sessions',label:'Sessions'},{id:'tasks',label:'Tasks'}],measure,'Measure')
 const shared=measure==='hours'?data.filter(d=>d.load.overlap):[]
 const chart=empty?blank('Nothing to chart for this week yet.',timerButton()):bars('week',data,view.week,'Each day this week')+
  '<p class="f09-key"><span class="solid">Measured</span>'+(measure==='hours'?'<span class="hatch">Planned</span><span class="notch">Daily goal</span>':'')+'</p>'+
  (shared.length?'<p class="fx-note">'+esc('Planned time adds every block. '+shared.map(d=>hours(d.load.overlap*60)+' overlaps on '+shortDay(d.date)).join(', ')+'.')+'</p>':'')+
  table('f09-week-table',['Day','Studied','Planned','Sessions','Tasks done'],data.map(d=>[dayName(d.date),hours(d.sec),plannedText(d.load),d.n,d.tasks]))
 const stat=(label,value,act)=>'<button type="button" class="f09-stat" data-f09="'+act+'">'+K.stat(label,value)+'</button>'
 const compare='<div class="f09-stats">'+stat('This week',hours(total),'week-all')+stat('Last week, same days',hours(was),'last-week')+stat('Tasks done',String(doneTasks(c.week.from,c.today).length),'tasks-done')+stat('Average session this week',c.runs?hours(total/c.runs):'None yet','week-all')+'</div>'
 return group('week','Week',figure('Each day',says,chart,seg)+figure('Sessions',view.week?'Showing '+filterName(view.week)+'.':c.runs?counted(c.list)+' this week.':'No sessions this week.',compare+weekList(c)))
}
const filterName=id=>id==='last'?'the same days last week':dayName(id)
function weekList(c){
 const f=view.week,list=f==='last'?S.sessions.list({from:add(c.week.from,-7),to:add(c.today,-7)}):f?S.sessions.list({from:f,to:f}):c.list
 const bar=f?'<div class="fx-actions">'+K.button('Show the whole week',{small:true,attrs:{'data-f09':'week-clear'}})+(f==='last'?'':K.button('Open in Schedule',{kind:'quiet',small:true,attrs:{'data-f09':'day-schedule','data-id':f}}))+'</div>':''
 return bar+(list.length?sessionList(list,view.all?500:5,'all'):'<p class="fx-note">No sessions in this view.</p>')
}

// Splits each session across the clock hours it covers.
function slices(list){
 const out=[]
 for(const s of list){
  let at=s.start
  const end=endOf(s)
  while(at<end){
   const d=new Date(at),next=Math.min(end,new Date(d.getFullYear(),d.getMonth(),d.getDate(),d.getHours()+1).getTime())
   if(next<=at)break
   out.push({s,hour:d.getHours(),weekday:d.getDay(),date:localDate(d),sec:(next-at)/1000})
   at=next
  }
 }
 return out
}
// Totals kept for each day, some from before sessions were stored.
const dayTotals=()=>new Map(dailyHistory.map(d=>[d.date,(+d.hours||0)*3600]))
const BAND=3
const bandName=b=>hourLabel(b*BAND)+'–'+hourLabel((b*BAND+BAND)%24)
function bestSentence(list){
 const runs=runsIn(list)
 if(runs<3)return'Best hours appear after 3 sessions. '+ui.plural(runs,'session')+' so far.'
 const rated={},seen=new Set()
 // One rating covers a whole session, so it counts once, at the session's start.
 for(const s of [...list].reverse())if(s.rating>0&&!seen.has(s.groupId||s.id)){seen.add(s.groupId||s.id);const b=Math.floor(new Date(s.start).getHours()/BAND);(rated[b]??=[]).push(+s.rating)}
 const focus=Object.entries(rated).filter(([,r])=>r.length>=5).map(([b,r])=>({b:+b,mean:r.reduce((a,v)=>a+v,0)/r.length,n:r.length})).sort((a,b)=>b.mean-a.mean)[0]
 if(focus)return'You focus best '+bandName(focus.b)+', rated '+focus.mean.toFixed(1)+' of 5 over '+focus.n+' sessions.'
 const by=Array(8).fill(0)
 for(const x of slices(list))by[Math.floor(x.hour/BAND)]+=x.sec
 return'You study most '+bandName(by.indexOf(Math.max(...by)))+'. Rate 5 sessions in one time band to see when you focus best.'
}
const inFilter=(x,f)=>f.type==='hour'?x.hour===f.hour:f.type==='cell'?x.weekday===f.weekday&&Math.floor(x.hour/BAND)===f.band:x.date===f.date
// The key of both colour grids. The swatches use the same steps as the cells.
const scale=(...more)=>'<p class="f09-scale" aria-hidden="true"><span>Less</span>'+[0,1,2,3,4].map(l=>'<i class="l'+l+'"></i>').join('')+'<span>More</span>'+more.filter(Boolean).map(x=>'<span class="f09-extra">'+x+'</span>').join('')+'</p>'
function habitsGroup(c){
 const from=add(c.today,-55),list=S.sessions.list({from,to:c.today}),cut=slices(list)
 const byHour=Array(24).fill(0);for(const x of cut)byHour[x.hour]+=x.sec
 const f=view.habit
 // The axis covers 06:00 to midnight and widens when earlier study exists.
 const first=Math.min(6,byHour.findIndex(v=>v)<0?6:byHour.findIndex(v=>v))
 const hourBars=byHour.map((sec,h)=>({id:String(h),value:sec,tick:h%3?'':hourTick(h),label:hourLabel(h)+'–'+hourLabel((h+1)%24)+': '+hours(sec)+' studied'})).slice(first)
 const best=figure('Best hours',bestSentence(list)+' Last 8 weeks.',runsIn(list)<3?blank('Not enough sessions to chart yet.',timerButton()):bars('hours',hourBars,f?.type==='hour'?String(f.hour):null,'Study time by hour of day')+table('f09-hours-table',['Hour','Studied'],hourBars.filter(x=>x.value).map(x=>[hourLabel(+x.id),hours(x.value)])))

 // Calendar of the last 35 days. Days kept only as totals are marked and stay out of best hours.
 const days=range(add(c.today,-34),35),recorded=S.sessions.totals({from:days[0],to:c.today,by:'day'}),old=dayTotals()
 const cells=days.map(date=>{const sec=recorded[date]||0,only=!sec&&old.get(date)>0;return{date,sec:only?old.get(date):sec,only}})
 const peak=Math.max(1,...cells.map(x=>x.sec)),level=sec=>sec?Math.min(4,Math.ceil(sec/peak*4)):0
 const active=cells.filter(x=>x.sec).length
 // Empty cells before the first day keep the columns on the week start.
 const offset=(S.parseDay(days[0]).getDay()-S.parseDay(c.week.from).getDay()+7)%7
 const calendar=figure('Last 35 days',active?'You studied on '+ui.plural(active,'day')+' of the last 35. Stronger colour means more time.':'No study time in the last 35 days.',
  '<div class="f09-calendar" role="group" aria-label="Study time for each of the last 35 days">'+range(c.week.from).map(d=>'<small aria-hidden="true">'+esc(ui.date(d,{weekday:'narrow'}))+'</small>').join('')+
  '<span aria-hidden="true"></span>'.repeat(offset)+
  cells.map(x=>{const text=dayName(x.date)+': '+(x.sec?hours(x.sec)+(x.only?', day total only':''):'no study'),first=x.date.slice(-2)==='01';return'<button type="button" data-f09="day" data-id="'+x.date+'" class="l'+level(x.sec)+(x.only?' only':'')+(first?' first':'')+'" tabindex="'+(x.date===c.today?0:-1)+'"'+(x.date===c.today?' aria-current="date"':'')+' aria-label="'+esc(text)+'" title="'+esc(text)+'">'+(first?esc(ui.date(x.date,{day:'numeric',month:'short'})):Number(x.date.slice(-2)))+'</button>'}).join('')+'</div>'+scale(cells.some(x=>x.only)?'<i class="only"></i><span>Day total only</span>':'','<i class="today"></i><span>Today</span>')+
  table('f09-days-table',['Day','Studied'],cells.filter(x=>x.sec).reverse().map(x=>[dayName(x.date),hours(x.sec)+(x.only?' (day total only)':'')])))

 const grid=Array.from({length:7},()=>Array(8).fill(0));for(const x of cut)grid[x.weekday][Math.floor(x.hour/BAND)]+=x.sec
 const order=range(c.week.from).map(d=>S.parseDay(d).getDay()),most=Math.max(1,...grid.flat())
 const weekdayName=w=>ui.date('2023-01-0'+(1+w),{weekday:'short'})
 const picked=f?.type==='cell'?f.weekday+'-'+f.band:''
 const heat=figure('Heatmap',list.length?'Weekday against time of day, last 8 weeks. Stronger colour means more time.':'The heatmap fills in as you finish sessions.',
  '<div class="f09-heat" role="group" aria-label="Study time by weekday and time of day"><span></span>'+Array.from({length:8},(_,b)=>'<small aria-hidden="true">'+esc(hourTick(b*BAND))+'</small>').join('')+
  order.map((w,row)=>'<small aria-hidden="true">'+esc(weekdayName(w))+'</small>'+grid[w].map((sec,b)=>{const text=weekdayName(w)+' '+bandName(b)+': '+(sec?hours(sec):'no study');return'<button type="button" data-f09="cell" data-id="'+w+'-'+b+'" data-row="'+row+'" data-col="'+b+'" class="l'+(sec?Math.min(4,Math.ceil(sec/most*4)):0)+'" tabindex="'+((picked?picked===w+'-'+b:!row&&!b)?0:-1)+'" aria-pressed="'+(picked===w+'-'+b)+'" aria-label="'+esc(text)+'" title="'+esc(text)+'"></button>'}).join('')).join('')+'</div>'+
  (list.length?scale():'')+
  table('f09-heat-table',['Weekday',...Array.from({length:8},(_,b)=>bandName(b))],order.map(w=>[weekdayName(w),...grid[w].map(v=>v?hours(v):'0')])))

 let shown=''
 if(f){
  const hit=[...new Set(cut.filter(x=>inFilter(x,f)).map(x=>x.s))]
  const name=f.type==='hour'?hourLabel(f.hour)+'–'+hourLabel((f.hour+1)%24):f.type==='cell'?weekdayName(f.weekday)+', '+bandName(f.band):dayName(f.date)
  shown=figure('Sessions',counted(hit)+' · '+name+'.','<div class="fx-actions">'+K.button('Clear',{small:true,attrs:{'data-f09':'habit-clear'}})+'</div>'+(hit.length?sessionList(hit,view.all?500:5,'all'):'<p class="fx-note">No sessions here.</p>'))
 }
 return group('habits','Habits',best+heat+calendar+focusFigure(c)+shown)
}
// A cycle counts while its session still does. Older cycles without a session always count.
function cycleRows(){
 const filter={from:add(localDate(),-6),to:localDate()},own=S.session?.cycles?.(filter)
 if(Array.isArray(own))return own
 const live=new Map()
 for(const s of L.list({removed:true}))if(s.groupId)live.set(s.groupId,live.get(s.groupId)||!s.removed)
 return S.read('lobdellSessions_v1',[]).filter(x=>x&&localDate(new Date(x.timestamp))>=filter.from&&live.get(x.id)!==false)
}
function focusFigure(c){
 const streak=S.streak(),cycles=cycleRows(),full=cycles.filter(x=>x.completed).length
 const week=L.list({from:add(c.today,-6),to:c.today}),n=runsIn(week),active=new Set(week.map(dayOf)).size
 const slips=slipsToday(),slip=slips.find(x=>x.id&&x.id===view.slip)
 const stat=(label,value,detail,act)=>'<button type="button" class="f09-stat" data-f09="'+act+'">'+K.stat(label,value,detail)+'</button>'
 return figure('Streak and focus','The streak rule is “'+streak.rule.toLowerCase()+'”. Rest days neither add to the streak nor break it.',
  '<div class="f09-stats">'+stat('Streak',ui.plural(streak.current,'day'),'Longest '+streak.longest+(streak.todayMet?' · today counted':''),'streak')+
  stat('Active days',active+' of 7','Last 7 days','active')+stat('Average session, 7 days',n?hours(sum(week)/n):'None yet',n?'Over '+ui.plural(n,'session'):'','active')+
  stat('Cycles completed',cycles.length?full+' of '+cycles.length:'None yet','Last 7 days','cycles')+
  stat('Distractions today',String(slips.length),'Fewer than 5 is the aim','slips')+'</div><div class="fx-actions">'+(window.logDistraction?K.button('Log distraction',{small:true,attrs:{'data-f09':'distract'}}):'')+
  // The entry just logged takes a reason in place, and skipping it costs nothing.
  (slip?K.button(slip.reason?timeOf(new Date(slip.time).getTime())+' · '+slip.reason:'Add a reason for '+timeOf(new Date(slip.time).getTime()),{kind:'quiet',small:true,attrs:{'data-edit':'distraction:'+slip.id+':reason'}}):'')+'</div>')
}
// The stored log keeps earlier days, so each entry is placed by its own local date.
const slipLog=()=>S.read('distractions_v1',{}).log||[]
const slipsToday=()=>slipLog().filter(x=>localDate(new Date(x.time))===localDate())

// ---------- Goals and deadlines ----------

const goalDefaults={hours:30,tasks:20,sessions:25,streak:7}
const goals=()=>({...goalDefaults,...S.read(GOALS,{})})
const goalNames={tasks:'Tasks to complete',sessions:'Sessions',streak:'Streak in days'}
// For a form that saves before it closes: a refused save keeps it open with its text.
const unsaved=result=>result?.problem?'Not saved yet. What you entered is still here.':''
// A refused save redraws the page behind the form, so the button that opened it is found again.
async function ask(form){
 const at=/** @type {HTMLElement|null} */(document.activeElement),{f09,id,key}=at?.dataset||{}
 const v=await ui.form(form)
 if(f09&&document.activeElement===document.body)land('[data-f09="'+f09+'"]'+(id?'[data-id="'+CSS.escape(id)+'"]':'')+(key?'[data-key="'+CSS.escape(key)+'"]':''))
 return v
}
function saveGoals(values){
 const target=T.week(localDate()).hours
 return S.undo.run('Weekly goals saved',()=>{
  S.write(GOALS,{...goals(),...values,...(target&&{hours:Math.round(target)})})
  window.loadWeeklyGoals?.()
 })
}
ui.editable('goal',Object.fromEntries(Object.entries(goalNames).map(([k,label])=>[k,{label,type:'number',min:1,max:k==='streak'?365:200,required:true,get:()=>goals()[k],set:(_,v)=>saveGoals({[k]:Math.round(v)})}])))
const dailySum=()=>[0,1,2,3,4,5,6].reduce((n,w)=>n+(S.isRest(w)?0:+getTodayGoal(undefined,w)||0),0)
// Scales the daily goals to add up to the weekly target, in quarter hours.
function matchDaily(){
 const target=T.week(localDate()).hours,total=dailySum()
 if(!target||!total)return
 /** @type {any[]} */
 const open=[0,1,2,3,4,5,6].filter(w=>!S.isRest(w)).map(w=>({w,now:+getTodayGoal(undefined,w)||0}))
 const next={...settings.dailyGoalByDay}
 let left=Math.round(target*4)
 open.forEach(x=>{x.q=Math.floor(x.now/total*target*4);x.rest=x.now/total*target*4-x.q;left-=x.q})
 for(const x of [...open].sort((a,b)=>b.rest-a.rest))if(left>0){x.q++;left--}
 for(const x of open)next[x.w]=x.q/4
 S.settings.set('dailyGoalByDay',next,'Daily goals matched to the weekly target')
}
function goalsFigure(c){
 const g=goals(),week=T.week(c.today),streak=S.streak()
 const done={tasks:doneTasks(c.week.from,c.today).length,sessions:c.runs,streak:streak.current}
 const parts=[...(week.hours?[[c.pace.doneSec/3600,week.hours]]:[]),...Object.keys(done).map(k=>[done[k],g[k]])]
 const progress=Math.round(parts.reduce((n,[a,b])=>n+Math.min(1,a/b),0)/parts.length*100)
 const row=(label,now,goalHtml,ratio,text)=>'<li class="f09-goal"><span>'+esc(label)+'</span><span class="f09-of"><span class="fx-num">'+esc(now)+'</span> of '+goalHtml+'</span>'+K.meter({value:ratio,max:1,label:text})+'</li>'
 const body='<ul class="f09-goals">'+(week.hours?row('Study hours',hours(c.pace.doneSec),'<button type="button" class="f09-link fx-num" data-f09="targets" title="Follows your weekly target">'+esc(hours(week.hours*3600))+'</button>',c.pace.doneSec/(week.hours*3600),'Study hours: '+hours(c.pace.doneSec)+' of '+hours(week.hours*3600)):
  '<li class="f09-goal"><span>'+esc('Study hours · '+hours(c.pace.doneSec))+'</span><span class="f09-of">No target set</span></li>')+
  Object.entries(goalNames).map(([k,label])=>row(label,String(done[k]),'<button type="button" class="f09-link fx-num" data-edit="goal:week:'+k+'" aria-label="Edit '+esc(label.toLowerCase())+' goal">'+esc(g[k])+'</button>',done[k]/g[k],label+': '+done[k]+' of '+g[k])).join('')+'</ul>'
 const total=dailySum(),differs=week.hours&&total&&Math.abs(total-week.hours)>=.5
 const match=differs?'<div class="f09-short"><span>'+esc('Daily goals add up to '+hours(total*3600)+'. Your weekly target is '+hours(week.hours*3600)+'.')+'</span>'+K.button('Match daily targets',{small:true,attrs:{'data-f09':'match'}})+'</div>':''
 return figure('Weekly goals',progress+'% of this week’s goals. '+(week.hours?'Hours follow your weekly target.':'Hours have no weekly target.'),body+match+kindsHtml(c),K.button('Edit',{small:true,attrs:{'data-f09':'goals','aria-label':'Edit weekly goals'}}))
}
// The four kinds of goal, each with its value, what it drives and the place that sets it.
function kindsHtml(c){
 const today=T.isRest(c.today)?'rest day today':hours(T.day(c.today)*3600)+' today'
 const row=(name,value,drives,act)=>'<li><button type="button" class="f09-link" data-f09="'+act+'"><strong>'+esc(name)+'</strong> · '+esc(value)+'</button><span class="fx-meta">'+esc(drives)+'</span></li>'
 return'<div class="f09-kinds"><h5>What each goal does</h5><ul>'+
  row('Daily goal',today,(+settings.streakMinMinutes?'Today':'Today and your streak')+', and how much of the week is due each day','daily-goal')+
  row('Weekly target',c.target.hours?hours(c.target.hours*3600)+(c.target.source==='override'?', your override':', the sum of your subjects'):'No target set','Your pace for the whole week','targets')+
  row('Subject targets',c.parts?'add to '+hours(c.parts*3600):'No target set','Which subject is behind, and catch-up blocks','subject-targets')+
  row('Weekly goals','tasks, sessions and streak','Progress in this panel only','goals')+'</ul></div>'
}
const deadlines=()=>S.read(DEADLINES,[])
function saveDeadlines(label,fn){
 return S.undo.run(label,()=>{
  const next=fn(deadlines())
  S.write(DEADLINES,next)
  if(window.v7)v7.deadlines=next
 })
}
const quoted=label=>'Deadline "'+label+'"'
const withSubject=d=>{const x=S.subjects.byCode(d.subject);const{subjectId,...rest}=d;return x?{...rest,subjectId:x.id}:rest}
const changeDeadline=(id,fields)=>saveDeadlines(quoted(fields.label||deadlines().find(d=>d.id===id)?.label)+' changed',list=>list.map(d=>d.id===id?withSubject({...d,...fields}):d))
function deleteDeadline(id){
 const d=deadlines().find(x=>x.id===id);if(!d)return
 const rows=[...host.querySelectorAll('.f09-deadline')].map(x=>x.dataset.ref),i=rows.indexOf('deadline:'+id)
 if(saveDeadlines(quoted(d.label)+' removed',list=>list.filter(x=>x.id!==id)).problem)return
 if(!visible()||i<0)return
 // Focus goes to the next row, then the one before, then the button that adds a deadline.
 draw()
 land(...[rows[i+1],rows[i-1]].filter(Boolean).map(ref=>'[data-ref="'+CSS.escape(ref)+'"]'),'[data-f09=deadline-add]')
 document.activeElement?.scrollIntoView({block:'nearest'})
}
const deadlineFields=(d={})=>[{name:'label',label:'What is due',value:d.label,required:true,placeholder:'Assignment or exam name'},{name:'subject',label:'Subject',type:'subject',value:d.subject||S.subjects.list()[0]?.code||'Other'},{name:'date',label:'Date',type:'date',value:d.date||'',required:true}]
// Deadlines stay in view for a week after their date, and older ones wait behind a button.
const recentFrom=()=>add(localDate(),-7)
// A saved deadline is shown and focused, also when its date puts it among the older ones.
function reveal(id){
 view.groups.goals=true
 if(deadlines().find(d=>d.id===id)?.date<recentFrom())view.pastDeadlines=true
 if(visible())S.open({kind:'deadline',id})
}
async function deadlineForm(id){
 const d=id&&deadlines().find(x=>x.id===id)
 let warned=d?.date||''
 const action=d?'Save':'Add deadline',key=d?d.id:S.uid('d-')
 const v=await ask({title:d?'Edit deadline':'Add deadline',action,fields:deadlineFields(d||{}),
  // A past date is allowed after one warning, because a late deadline is still worth tracking.
  validate:v=>{
   if(v.date<localDate()&&v.date!==warned){warned=v.date;return dayName(v.date)+' has passed. Choose '+action+' again to keep it as '+(v.date<recentFrom()?'past.':'overdue.')}
   return unsaved(d?changeDeadline(key,v):saveDeadlines(quoted(v.label)+' added',list=>[...list,withSubject({id:key,...v})]))
  }})
 if(v)reveal(key)
}
const field=(key,label,type,extra)=>({label,type,required:true,get:id=>deadlines().find(d=>d.id===id)?.[key],set:(id,v)=>{changeDeadline(id,{[key]:v});if(key==='date'&&v<recentFrom())view.pastDeadlines=true},...extra})
ui.editable('deadline',{label:field('label','Deadline name','text'),date:field('date','Deadline date','date'),subject:field('subject','Deadline subject','subject')})
S.actions.register('deadline',d=>[{id:'edit',label:'Edit',run:()=>deadlineForm(d.id)},{id:'delete',label:'Remove',danger:true,run:()=>deleteDeadline(d.id)}])
function deadlineFigure(c){
 const all=[...deadlines()].sort((a,b)=>String(a.date).localeCompare(String(b.date))),cut=recentFrom(),older=all.some(d=>d.date<cut)
 const shown=view.pastDeadlines?all:all.filter(d=>d.date>=cut),hidden=all.length-shown.length
 const row=d=>{
  const n=ui.daysTo(d.date),when=n===0?'Today':n>0?'In '+ui.plural(n,'day'):d.date>=cut?'Overdue by '+ui.plural(-n,'day'):'Past, '+ui.plural(-n,'day')+' ago'
  return'<li class="fx-row f09-deadline" tabindex="-1" data-ref="deadline:'+esc(d.id)+'"><span class="grow"><button type="button" class="f09-link title" data-edit="deadline:'+esc(d.id)+':label">'+esc(d.label)+'</button><span class="fx-meta"><button type="button" class="f09-link" data-edit="deadline:'+esc(d.id)+':subject" aria-label="Subject '+esc(d.subject)+'">'+esc(d.subject)+'</button><button type="button" class="f09-link" data-edit="deadline:'+esc(d.id)+':date" aria-label="Date '+esc(dayName(d.date))+'">'+esc(dayName(d.date))+'</button></span></span>'+
   K.badge(when,n<7&&d.date>=cut?'warn':'')+K.button('',{kind:'quiet',small:true,iconName:'x',attrs:{'data-f09':'deadline-delete','data-id':d.id,'aria-label':'Remove deadline '+d.label}})+'</li>'
 }
 const next=all.find(d=>d.date>=c.today),late=all.filter(d=>d.date>=cut&&d.date<c.today).length
 return figure('Deadlines',next?next.label+' is next, '+ui.due(next.date)+'.'+(late?' '+late+' overdue.':''):'No upcoming deadlines.'+(late?' '+late+' overdue. Remove one once it is handed in.':''),
  (shown.length?'<ul class="fx-list">'+shown.map(row).join('')+'</ul>':'<p class="fx-note">Add a date and it raises that subject in your suggestions.</p>')+(older?K.button(hidden?'Show '+hidden+' past':'Hide past',{kind:'quiet',small:true,attrs:{'data-f09':'past'}}):''),
  K.button('Add deadline',{small:true,iconName:'plus',attrs:{'data-f09':'deadline-add'}}))
}

// ---------- Report ----------

const weekAt=date=>{const w=S.week(S.parseDay(date));return{from:w.from,to:w.to}}
function weekOptions(){
 const now=S.week().from
 return Array.from({length:9},(_,i)=>{const from=add(now,-7*i),to=add(from,6);return[from,(i===0?'This week':i===1?'Last week':ui.date(from,{day:'numeric',month:'short'})+' to '+ui.date(to,{day:'numeric',month:'short'}))]})
}
function reviewAnswers(from){
 const saved=S.read('study_week_reviews_v1',[]).find(r=>r.id===from)?.answers
 const answers=saved||(from===S.week().from?S.read('analyticsState_v4',{}).weeklyReview:null)||{}
 return Object.entries({workedWell:'Worked well',improve:'To improve',focus:'Next focus'}).map(([k,label])=>[label,answers[k]]).concat(Object.entries(answers).filter(([k])=>!['workedWell','improve','focus'].includes(k))).filter(([,v])=>v)
}
function report(from=S.week().from){
 const to=add(from,6),today=localDate(),end=today<to?today:to
 const list=L.list({from,to:end}).reverse(),total=sum(list),running=end===today&&from<=today
 const days=range(from).map(date=>{
  // Only blocks that have ended can be followed or missed, as in the weekly review.
  const mine=list.filter(s=>dayOf(s)===date),all=planned(date),blocks=all.filter(b=>S.parseDay(date).getTime()+b.end*6e4<=Date.now()),load=P.load(date)
  return{date,sec:sum(mine),sessions:runsIn(mine),plan:load.sum*60,load,followed:blocks.filter(b=>P.outcome(date,b.id).followed).length,blocks:blocks.length,ahead:all.length-blocks.length}
 })
 const done={};for(const s of list)done[s.subjectId]=(done[s.subjectId]||0)+s.durationSec
 const subjects=S.subjects.list({archived:true,other:true}).filter(x=>!x.archived&&!x.reserved||done[x.id]).map(x=>{
  const target=x.reserved||x.archived?0:T.week(from,x.id).hours*3600,sec=done[x.id]||0
  return{code:x.code,archived:x.archived,sec,target,gap:Math.max(0,target-sec)}
 })
 // The running week is compared over the same elapsed days.
 const was=S.sessions.total({from:add(from,-7),to:add(running?end:to,-7)}),streak=S.streak()
 return{from,to,end,running,total,was,days,subjects,list,sessions:runsIn(list),streak,target:T.week(from).hours*3600,tasks:doneTasks(from,end).length,answers:reviewAnswers(from)}
}
const change=r=>(r.total>=r.was?'+':'-')+hours(Math.abs(r.total-r.was))+' against '+(r.running?'the same days last week':'the week before')
const title=r=>'Study report, '+dayName(r.from)+' to '+dayName(r.to)
const NONE='No target set',bare=x=>x.archived?'Archived':NONE
function sections(r){
 return[
  ['Summary',['Measure','Value'],[['Studied',hours(r.total)],['Weekly target',r.target?hours(r.target):NONE],['Change',change(r)],['Tasks completed',r.tasks],['Sessions',r.sessions],...(r.list.length>r.sessions?[['Session entries',r.list.length+', one for each subject and day']]:[]),['Average session',r.sessions?hours(r.total/r.sessions):'None yet'],['Current streak',ui.plural(r.streak.current,'day')+' ('+r.streak.rule+')']]],
  ['Subjects',['Subject','Studied','Target','Left to target'],r.subjects.map(x=>[x.code,hours(x.sec),x.target?hours(x.target):bare(x),x.target?hours(x.gap):''])],
  ['Each day, plan beside actual',['Day','Planned','Studied','Sessions','Blocks followed'],r.days.map(d=>[dayName(d.date),plannedText(d.load),d.date>r.end?'Not yet':hours(d.sec),d.sessions,d.blocks?d.followed+' of '+d.blocks:d.ahead?'Not yet':''])],
  ['Sessions',['Day','Start','Subject','Length','Note'],r.list.map(s=>[dayName(startDay(s)),timeOf(s.start)+(startDay(s)===dayOf(s)?'':', counted on '+dayName(dayOf(s))),s.subject,hours(s.durationSec),s.note||''])],
  ...(r.answers.length?[['Weekly review',['Prompt','Answer'],r.answers]]:[])]
}
const reportHtml=r=>sections(r).map(([name,head,rows])=>'<h3>'+esc(name)+'</h3>'+(rows.length?'<div class="f09-table"><table><thead><tr>'+head.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((v,i)=>i?'<td>'+esc(v)+'</td>':'<th scope="row">'+esc(v)+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p class="fx-note">None.</p>')).join('')
const reportText=r=>[title(r),...sections(r).map(([name,head,rows])=>'\n'+name.toUpperCase()+'\n'+(rows.length?(name==='Summary'||name==='Weekly review'?rows.map(row=>row.join(': ')):[head.join(' | '),...rows.map(row=>row.filter(v=>v!=='').join(' | '))]).join('\n'):'None'))].join('\n')+'\n'
// A leading =, +, - or @ would run as a formula in a spreadsheet.
const cell=v=>{let t=String(v??'');if(/^[=+\-@\t\r]/.test(t))t="'"+t;return/[",\n]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t}
function reportCsv(r){
 // The first table keeps the columns of the earlier time report.
 const head=['Subject,Hours Studied,Weekly Target,Percentage',...r.subjects.map(x=>[cell(x.code),(x.sec/3600).toFixed(2),x.target?x.target/3600:bare(x),x.target?(x.sec/x.target*100).toFixed(1)+'%':''].join(','))]
 const rest=sections(r).filter(([name])=>name!=='Subjects').flatMap(([name,cols,rows])=>['',cell(name),cols.map(cell).join(','),...rows.map(row=>row.map(cell).join(','))])
 return[...head,...rest].join('\n')+'\n'
}
// The browser does not say whether the file was kept, so the notice names the file and claims no more.
function save(name,text,type){
 const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a')
 a.href=url;a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(url),1000)
 showToast('Download started: '+name,'info')
}
const fileName=(kind,from,ext)=>kind+'-'+from+'-to-'+add(from,6)+'.'+ext
const exportCsv=(from=S.week().from)=>save(fileName('time-report',from,'csv'),reportCsv(report(from)),'text/csv')
const exportText=(from=S.week().from)=>save(fileName('weekly-report',from,'txt'),reportText(report(from)),'text/plain')
async function copyText(from){
 const text=reportText(report(from))
 try{await navigator.clipboard.writeText(text)}
 catch{
  const area=document.createElement('textarea');area.value=text;document.body.append(area);area.select()
  const ok=document.execCommand('copy');area.remove()
  if(!ok){showToast('Could not copy. Download the text instead.','error');return}
 }
 showToast('Report for '+dayName(from)+' to '+dayName(add(from,6))+' copied','success')
}
function printReport(from){
 const r=report(from)
 document.getElementById('f09-print')?.remove()
 const page=document.createElement('div')
 page.id='f09-print'
 page.innerHTML='<h2>'+esc(title(r))+'</h2>'+reportHtml(r)
 document.body.append(page)
 document.body.classList.add('f09-printing')
 addEventListener('afterprint',()=>{document.body.classList.remove('f09-printing');page.remove()},{once:true})
 window.print()
}
const exportButtons=()=>K.button('CSV',{kind:'primary',attrs:{'data-export':'csv'}})+K.button('Copy text',{attrs:{'data-export':'copy'}})+K.button('Print or PDF',{attrs:{'data-export':'print'}})
const runExport=(kind,from)=>({csv:exportCsv,copy:copyText,print:printReport,text:exportText})[kind](from)
const weekSelect=from=>'<label class="f09-week"><span>Week</span><select class="fx-input" name="week">'+weekOptions().map(([v,l])=>'<option value="'+v+'"'+(v===from?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>'
function exportMenu(anchor){
 ui.popover(anchor,(el,close)=>{
  el.classList.add('f09-export')
  el.innerHTML=exportButtons()+weekSelect(S.week().from)+K.button('Preview',{kind:'quiet',attrs:{'data-export':'preview'}})
  el.addEventListener('click',e=>{
   const b=e.target.closest('[data-export]');if(!b)return
   const from=el.querySelector('select').value
   close()
   if(b.dataset.export==='preview')openReport(from)
   else runExport(b.dataset.export,from)
  })
 },{label:'Export the weekly report'})
}
function openReport(from=S.week().from){
 const sheet=ui.sheet({title:'Weekly report',kind:'wide',content:'<div class="f09-report">'+weekSelect(from)+'<div class="fx-actions">'+exportButtons()+K.button('Text file',{attrs:{'data-export':'text'}})+'</div><div class="f09-preview"></div></div>'})
 const select=sheet.body.querySelector('select'),draw=()=>{const r=report(select.value);sheet.body.querySelector('.f09-preview').innerHTML='<p class="fx-note">'+esc(title(r))+'</p>'+reportHtml(r)}
 select.addEventListener('change',draw)
 sheet.body.addEventListener('click',e=>{const b=e.target.closest('[data-export]');if(b)runExport(b.dataset.export,select.value)})
 draw()
}

// ---------- Small lists behind single numbers ----------

function popList(anchor,heading,rows,empty,extra=''){
 ui.popover(anchor,(el,close)=>{
  el.classList.add('f09-pop')
  el.innerHTML='<h3>'+esc(heading)+'</h3>'+(rows.length?'<ul class="fx-list">'+rows.join('')+'</ul>':'<p class="fx-note">'+esc(empty)+'</p>')+extra
  el.addEventListener('click',e=>{if(e.target.closest('[data-open],[data-f09]')){const b=e.target.closest('[data-f09]');close();if(b)act(b)}})
 },{label:heading})
}
const timerButton=()=>S.sessions.list().length?K.button('Open timer',{kind:'quiet',small:true,attrs:{'data-f09':'timer'}}):''
const plainRow=(title,detail='',open='')=>'<li class="fx-row">'+(open?'<button type="button" class="f09-link grow" data-open="'+esc(open)+'">':'<span class="grow">')+'<span class="title">'+esc(title)+'</span><span class="fx-meta">'+esc(detail)+'</span>'+(open?'</button>':'</span>')+'</li>'
function formula(anchor,id){
 const today=localDate(),x=id&&S.subjects.get(id),p=T.pace(today,id||undefined),week=S.week()
 const goals=range(week.from).map(d=>[d,T.day(d)]),all=goals.reduce((n,[,h])=>n+h,0),gone=goals.filter(([d])=>d<today).reduce((n,[,h])=>n+h,0)
 popList(anchor,x?x.code+' pace':'Weekly pace',[
  plainRow('Target '+hours(p.targetSec),x?'For this week':T.week(today).source==='override'?'Your override':'All subjects'),
  plainRow('Finished days hold '+hours(gone*3600)+' of '+hours(all*3600),'Daily goals set each day’s share'),
  plainRow('Expected by now '+hours(p.expectedSec),'Target × '+hours(gone*3600)+' ÷ '+hours(all*3600)),
  plainRow('Done '+hours(p.doneSec),'Measured sessions, today included'),
  plainRow(statusText(p),p.status==='behind'?'Behind starts at a 30 minute gap':'Today is counted from tomorrow')
 ],'')
}
function dayPopover(anchor,date){
 const list=S.sessions.list({from:date,to:date}),sec=sum(list),old=!sec&&(dailyHistory.find(d=>d.date===date)?.hours||0)*3600
 popList(anchor,dayName(date)+' · '+(sec?hours(sec):old?hours(old)+', day total only':'no study'),list.map(s=>plainRow(s.subject+' · '+hours(s.durationSec),startDay(s)===date?timeOf(s.start):'From '+dayName(startDay(s))+', '+timeOf(s.start),'session:'+s.id)),old?'This total was recorded before sessions were kept.':'No sessions on this day.',
  '<div class="fx-actions">'+(list.length?K.button('Show in list',{small:true,attrs:{'data-f09':'day-filter','data-id':date}}):'')+K.button('Open in Schedule',{kind:'quiet',small:true,attrs:{'data-f09':'day-schedule','data-id':date}})+'</div>')
}

// Stands in for a control that a redraw replaces, so its popover stays open and focus returns to the new one.
const lasting=selector=>new Proxy({},{get(_,key){
 /** @type {any} */
 const el=host.querySelector(selector)
 if(key==='isConnected')return!!el
 const value=el?.[key]
 return typeof value==='function'?value.bind(el):value
}})
function slipsPopover(){
 if(slipLog().some(x=>!x.id))S.quietly(S.giveIds)
 /** @type {HTMLElement} */
 let box
 const row=x=>{const at=timeOf(new Date(x.time).getTime());return'<li class="fx-row" data-ref="distraction:'+esc(x.id)+'"><span class="grow"><button type="button" class="f09-link title" data-edit="distraction:'+esc(x.id)+':reason" aria-label="'+esc((x.reason||'Add a reason')+', distraction at '+at)+'">'+esc(x.reason||'Add a reason')+'</button><span class="fx-meta">'+esc(dayName(localDate(new Date(x.time)))+', '+at)+'</span></span>'+
  (S.session?.undistract?K.button('Remove',{kind:'quiet danger',small:true,attrs:{'data-slip':x.id,'aria-label':'Remove distraction at '+at}}):'')+'</li>'}
 const fill=()=>{
  const list=slipsToday(),earlier=slipLog().length-list.length
  K.draw(box,'<h3>Distractions today</h3>'+(list.length?'<ul class="fx-list">'+list.map(row).join('')+'</ul>':'<p class="fx-note">None logged today.</p>')+
   (earlier?'<div class="fx-actions">'+K.button(ui.plural(earlier,'earlier entry','earlier entries')+' in Logs',{kind:'quiet',small:true,attrs:{'data-slip-logs':true}})+'</div>':''))
 }
 // Focus stays in the list when an edit ends on a control that is drawn again.
 const settle=()=>setTimeout(()=>{const to=/** @type {HTMLElement|null} */(box.querySelector('[data-edit]')||box.querySelector('h3'));if(box.isConnected&&document.activeElement===document.body)to?.focus({preventScroll:true})},40)
 // A press outside closes the list, so a reason being typed is saved first.
 const finish=e=>{
  if(!box?.isConnected){end();return}
  const input=box.querySelector('.st-inline input')
  if(input&&!box.contains(e.target))input.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Enter'}))
 }
 addEventListener('pointerdown',finish,true)
 const stop=S.on('distractions_v1',()=>{
  if(!box?.isConnected){end();return}
  fill();settle()
 })
 const end=()=>{stop();removeEventListener('pointerdown',finish,true)}
 ui.popover(lasting('[data-f09=slips]'),(el,close)=>{
  box=el
  el.classList.add('f09-pop')
  fill()
  el.addEventListener('click',e=>{
   const gone=e.target.closest('[data-slip]')
   if(gone)S.session.undistract(gone.dataset.slip)
   else if(e.target.closest('[data-slip-logs]')){close();S.open({feature:'logs'})}
  })
  el.addEventListener('keydown',settle)
 },{label:'Distractions today'})
}

// ---------- Draft actions ----------

async function editDraft(key){
 const c=current(),d=catchUp(c,subjectRows(c)),b=d.blocks.find(x=>x.item.key===key)
 if(!b)return
 const days=range(c.today,8).filter(x=>x<=c.week.to)
 const v=await ask({title:'Edit suggested block',action:'Save',fields:[
  {name:'date',label:'Day',type:'select',value:b.date,options:days.map(x=>[x,dayName(x)])},
  {name:'start',label:'Start',type:'time',value:P.clock(b.start),required:true},
  {name:'minutes',label:'Minutes',type:'number',value:b.end-b.start,min:15,max:240,step:5,required:true}],
  validate:v=>{
   const start=P.mins(v.start),end=start+ +v.minutes
   if(!P.gaps(v.date,{min:5}).some(g=>g.start<=start&&g.end>=end))return'That time is not free'
   return d.blocks.some(x=>x.item.key!==key&&x.date===v.date&&x.start<end&&start<x.end)?'That overlaps another suggested block':''
  }})
 if(!v)return
 const start=P.mins(v.start)
 draft.edits[key]={date:v.date,start,end:start+ +v.minutes}
 draw()
 reviewSheet?.refresh()
}
// A plan sheet closes once its blocks are stored, and before the redraw, so focus returns to the page.
function accept(sheet){
 const c=current(),d=catchUp(c,subjectRows(c))
 if(!d.blocks.length)return
 const result=P.accept(d.blocks,{label:ui.plural(d.blocks.length,'catch-up block')+' for '+names([...new Set(d.blocks.map(b=>S.subjects.get(b.item.subjectId).code))])+' added'})
 // A slot filled since the preview goes back to the planner for a new time.
 for(const b of result.taken||[])delete draft.edits[b.item.key]
 draft.note=result.taken?.length?'This time is taken now. Here is a new suggestion.':''
 if(result.ok&&!result.taken.length)Object.assign(draft,{edits:{},dropped:new Set()})
 if(!result.problem||result.taken.length===d.blocks.length)sheet?.close()
 draw()
 if(sheet&&document.activeElement===document.body)land('[data-f09=review]','.f09-expand')
}
let reviewSheet
function openReview(){
 const sheet=ui.sheet({title:'Catch-up plan',kind:'panel',onClose:()=>{reviewSheet=null},content:''})
 const refresh=()=>{
  const c=current(),d=catchUp(c,subjectRows(c))
  if(!d.blocks.length){sheet.close();return}
  K.draw(sheet.body,'<div class="f09-review" data-feature="F09-review"><p>'+esc(draftSentence(d))+'</p>'+blocksHtml(d,c)+'</div>')
  sheet.setActions([{label:'Cancel'},{label:'Accept '+ui.plural(d.blocks.length,'block'),primary:true,run:()=>accept(sheet)}])
 }
 sheet.body.addEventListener('click',e=>{
  const b=e.target.closest('[data-f09]');if(!b)return
  act(b);refresh()
 })
 reviewSheet={refresh}
 refresh()
}
async function lowerTarget(id,minutes){
 const x=S.subjects.get(id),today=localDate(),now=T.week(today,id).hours,next=Math.max(0,Math.floor((now-minutes/60)*2)/2)
 await ask({title:'Lower '+x.code+' for this week',body:'The usual target of '+hours(x.weeklyHours*3600)+' stays for other weeks.',action:'Lower target',fields:[{name:'hours',label:'Hours this week',type:'number',value:next,min:0,max:now,step:.5,required:true}],
  validate:v=>unsaved(T.setWeek(S.week().from,id,+v.hours))})
}

// ---------- Events ----------

// Runs a command another section published, and says whether there was one.
const command=name=>{const c=S.commands.get(name);if(c)c.run('');return!!c}
// Opens the weekly target, or the target of one subject.
function openTarget(id){
 if(S.setup?.focusTarget)S.setup.focusTarget(id||undefined)
 else if(!id&&command('setting-weeklyTarget'))return
 else if(window.openSubjects)window.openSubjects()
 else S.open({feature:'settings'})
}
// Puts focus on the first of these controls that is on the page after a redraw.
function land(...selectors){
 for(const s of selectors){const el=host.querySelector(s);if(el instanceof HTMLElement){el.focus({preventScroll:true});return}}
}
function act(el){
 const{f09,id,key,code,chart}=el.dataset,c=()=>current()
 const set=(k,v)=>{view[k]=v;view.all=false;draw()}
 const map={
  start:()=>S.session?.start?S.session.start({subjectId:S.subjects.byCode(code)?.id,go:true}):window.v8StartSession?.(code,Math.round((LOBDELL_STEPS?.[1]?.duration||1800)/60),true),
  log:()=>logSheet()?.(code?{subject:code,subjectId:S.subjects.byCode(code)?.id}:{}),
  targets:()=>openTarget(id),
  'subject-targets':()=>openTarget(S.subjects.list()[0]?.id),
  'daily-goal':()=>S.setup?.focusTarget?S.setup.focusTarget('goal:'+S.parseDay(localDate()).getDay()):command('setting-goals')||openTarget(),
  schedule:()=>S.open({feature:'schedule'}),
  timer:()=>S.open({feature:'timer'}),
  'day-schedule':()=>{S.open({feature:'schedule'});window.selectScheduleDay?.((S.parseDay(id).getDay()+6)%7)},
  expand:()=>{view.open.has(id)?view.open.delete(id):view.open.add(id);draw()},
  formula:()=>formula(el,id),
  accept:()=>accept(),
  review:openReview,
  'draft-edit':()=>editDraft(key),
  'draft-drop':()=>{draft.dropped.add(key);delete draft.edits[key];draw()},
  'restore-drops':()=>{draft.dropped.clear();draw();land('.f09-draft-row button','[data-f09=accept]')},
  'not-now':()=>{const w=c(),list=subjectRows(w).filter(r=>r.pace.status==='behind').map(r=>r.x);S.undo.run('Catch-up for '+names(list.map(x=>x.code))+' hidden until tomorrow',()=>list.forEach(x=>S.links.dismiss(behindKey(x.id,w.week.from),{until:w.today})))},
  'hide-suggestions':()=>S.settings.set('hideCatchUp',true,'Catch-up suggestions hidden'),
  'show-suggestions':()=>S.settings.set('hideCatchUp',false,'Catch-up suggestions shown'),
  lower:()=>lowerTarget(id,+el.dataset.min),
  'restore-target':()=>T.clearWeek(S.week().from,id),
  bar:()=>{
   if(chart==='week')set('week',view.week===id?null:id)
   else set('habit',view.habit?.type==='hour'&&view.habit.hour===+id?null:{type:'hour',hour:+id})
  },
  cell:()=>{const[weekday,band]=id.split('-').map(Number),f=view.habit;set('habit',f?.type==='cell'&&f.weekday===weekday&&f.band===band?null:{type:'cell',weekday,band})},
  day:()=>dayPopover(el,id),
  'day-filter':()=>set('habit',{type:'day',date:id}),
  'habit-clear':()=>{const f=view.habit;set('habit',null);land(f?.type==='hour'?'.f09-bars-hours button[data-id="'+f.hour+'"]':f?.type==='cell'?'.f09-heat button[data-id="'+f.weekday+'-'+f.band+'"]':'.f09-calendar button[data-id="'+f?.date+'"]')},
  'week-clear':()=>{const f=view.week;set('week',null);land(f==='last'?'[data-f09=last-week]':'.f09-bars-week button[data-id="'+f+'"]')},
  'week-all':()=>{view.groups.week=true;set('week',null);host.querySelector('[data-group=week]')?.scrollIntoView({block:'start',behavior:studyReduced()?'auto':'smooth'})},
  'last-week':()=>set('week','last'),
  all:()=>{const list=el.closest('.f09-figure')?.querySelectorAll('.f09-session'),last=list?.[list.length-1]?.dataset.ref,box=el.closest('[data-group]')?.dataset.group;view.all=true;draw();land('[data-group='+box+'] [data-ref="'+last+'"]+li button')},
  'tasks-done':()=>{const w=c();popList(el,'Tasks done this week',doneTasks(w.week.from,w.today).map(t=>plainRow(t.task,dayName(localDate(new Date(t.completedAt))),'task:'+t.id)),'No tasks completed this week.')},
  streak:()=>{
   const today=localDate(),done=S.sessions.totals({from:add(today,-13),by:'day'}),old=dayTotals()
   popList(el,'Last 14 days',range(add(today,-13),14).reverse().map(d=>{
    // The streak takes the larger of the sessions and the stored day total, so the list does too.
    const sec=done[d]||0,more=(old.get(d)||0)-sec>=60
    return plainRow(dayName(d),T.isRest(d)?'Rest day':hours(more?old.get(d):sec)+' of '+hours((+settings.streakMinMinutes*60)||T.day(d)*3600)+(!more?'':sec?' · day total, its sessions add to '+hours(sec):' · day total only'))
   }),'')
  },
  active:()=>{const w=c();popList(el,'Sessions, last 7 days',S.sessions.list({from:add(w.today,-6),to:w.today}).map(s=>plainRow(s.subject+' · '+hours(s.durationSec),began(s),'session:'+s.id)),'No sessions in the last 7 days.')},
  cycles:()=>popList(el,'Cycles, last 7 days',[...cycleRows()].reverse().map(x=>plainRow(x.completed?'Completed':'Stopped early',shortDay(localDate(new Date(x.timestamp)))+' '+timeOf(new Date(x.timestamp).getTime())+(x.subject?' · '+x.subject:''))),'No Lobdell cycles recorded.'),
  slips:slipsPopover,
  distract:()=>{
   const last=slipLog().at(-1)?.id
   if(S.session?.distract)S.session.distract()
   else S.undo.run('Distraction logged',()=>window.logDistraction())
   const row=slipLog().at(-1)?.id
   if(row!==last)view.slip=row||''
   draw()
  },
  match:matchDaily,
  goals:async()=>{
   const g=goals()
   await ask({title:'Weekly goals',body:'Study hours follow your weekly target.',fields:Object.entries(goalNames).map(([name,label])=>({name,label,type:'number',value:g[name],min:1,max:name==='streak'?365:200,required:true})),
    validate:v=>unsaved(saveGoals(Object.fromEntries(Object.entries(v).map(([k,x])=>[k,Math.round(+x)]))))})
  },
  'deadline-add':()=>deadlineForm(),
  'deadline-delete':()=>deleteDeadline(id),
  past:()=>{view.pastDeadlines=!view.pastDeadlines;draw()},
  export:()=>exportMenu(el),
  'log-head':()=>logSheet()?.({})
 }
 map[f09]?.()
}
K.on(host,'click','[data-f09]',act)
K.on(host,'click','[data-measure]',el=>{view.measure=el.dataset.measure;draw()})
// Arrow keys move inside one chart.
K.on(host,'keydown','.f09-bars button,.f09-calendar button,.f09-heat button',(el,e)=>{
 const all=[...el.parentElement.querySelectorAll('button')],i=all.indexOf(el)
 const across=el.parentElement.classList.contains('f09-calendar')?7:el.parentElement.classList.contains('f09-heat')?8:0
 const to={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:all.length-1,...(across&&{ArrowUp:i-across,ArrowDown:i+across})}[e.key]
 if(to===undefined)return
 e.preventDefault();e.stopPropagation()
 const next=all[Math.max(0,Math.min(all.length-1,to))]
 el.tabIndex=-1;next.tabIndex=0;next.focus()
})
host.addEventListener('toggle',e=>{
 const d=e.target
 if(!d.dataset?.group||view.groups[d.dataset.group]===d.open)return
 view.groups[d.dataset.group]=d.open
 S.device.set('f09-groups',view.groups)
},true)
S.device.get('f09-groups').then(saved=>{if(saved){Object.assign(view.groups,saved);for(const d of host.querySelectorAll('[data-group]'))d.open=view.groups[d.dataset.group]}})
// A redraw waits while a field is open, so it runs once the field closes.
host.addEventListener('focusout',()=>setTimeout(()=>{if(host.dataset.stale)draw()},50))

// ---------- Drawing ----------

let drawn=''
/** @param {boolean} [changedOnly] */
function draw(changedOnly){
 const c=current(),rows=subjectRows(c)
 // An empty page keeps its one step in the panel below.
 const actions=(logSheet()&&L.list().length?K.button('Log time',{iconName:'plus',attrs:{'data-f09':'log-head'}}):'')+K.button('Report',{iconName:'arrow-up-right',attrs:{'data-f09':'export','aria-haspopup':'dialog'}})
 const html=K.head('Analytics',{sub:'Week of '+dayName(c.week.from)+' to '+dayName(c.week.to),actionsHtml:actions})+answerHtml(c,rows)+
  weekGroup(c)+habitsGroup(c)+group('goals','Goals',goalsFigure(c)+deadlineFigure(c))
 if(changedOnly&&html===drawn&&!host.dataset.stale)return
 if(K.draw(host,html))drawn=html
}
const visible=()=>document.body.dataset.activeSub==='analytics'
let waiting=false
// Hidden Analytics is drawn when it is shown (the observer below), not on every write.
// Many parts of the app ask for a redraw, so an unchanged page is kept.
function redraw(){
 if(waiting||!visible())return
 waiting=true
 queueMicrotask(()=>{waiting=false;try{draw(true)}catch(error){console.warn('[Study] analytics failed to draw',error)}})
}
S.on(null,redraw)
S.onRefresh(['study_sessions_v1','settings_v4',DEADLINES,GOALS,'study_week_targets_v1','study_subjects_v1','study_links_v1','distractions_v1'],redraw)
new MutationObserver(()=>{redraw()}).observe(document.body,{attributes:true,attributeFilter:['data-active-sub']})
S.tick(redraw)
matchMedia('(max-width:760px)').addEventListener('change',redraw)
S.onOpen('analytics',({kind,id})=>{
 if(kind==='deadline'){view.groups.goals=true;if(deadlines().find(d=>d.id===id)?.date<add(localDate(),-7))view.pastDeadlines=true}
 draw()
 if(kind==='deadline')host.querySelector('[data-group=goals]').open=true
})

// ---------- Names other code calls ----------

const logsOld=!S.replaced.has('F10')
const keep=(name,fn)=>{const old=/** @type {any} */(window)[name];Object.assign(window,{[name](...args){if(logsOld&&typeof old==='function')old.apply(this,args);return fn()}})}
// The old log page keeps its own charts until F10 replaces it.
for(const name of ['initCharts','updateCharts','renderStreakHeatmap'])keep(name,redraw)
Object.assign(window,Object.fromEntries(['renderWeekOverview','updateWeeklyComparison','updateRecoveryPlan','renderBestHoursChart','renderTimeReport','updateWeeklyGoalsDisplay','renderSubjectHealth','renderSuggestList','renderHeatmap','renderStreakAndQuality','renderDeadlines'].map(name=>[name,redraw])))
window.f09Redraw=redraw
window.setWeekView=type=>{view.measure=['hours','tasks','sessions'].includes(type)?type:'hours';redraw()}
window.updateSubjectDeficit=()=>{
 const grid=document.getElementById('subjectDeficitGrid')
 if(grid&&!S.replaced.has('F03'))grid.innerHTML=subjectRows(current()).filter(r=>r.pace.targetSec).slice(0,6).map(({x,pace})=>'<div class="deficit-item '+(pace.status==='behind'?'behind':'ahead')+'"><div class="deficit-subject">'+esc(x.code)+'</div><div class="deficit-value">'+esc(statusText(pace))+'</div></div>').join('')
 redraw()
}
window.healthFor=subject=>{
 const x=S.subjects.byCode(subject);if(!x||x.reserved)return null
 const p=T.pace(localDate(),x.id);if(!p.targetSec)return null
 return{subject:x.code,target:p.targetSec/3600,studied:p.doneSec/3600,ratio:Math.min(1,p.doneSec/p.targetSec),status:p.status==='behind'?'behind':'ontrack',label:{behind:'Behind',ahead:'Ahead',on:'On pace',done:'Done'}[p.status]}
}
window.applyRecoveryPlan=()=>{
 const c=current(),d=catchUp(c,subjectRows(c))
 if(d.blocks.length)openReview()
 else S.open({feature:'schedule'})
}
S.commands.register({id:'f09-report',title:'Weekly report',words:['weekly report','export report','study report','print report'],icon:'chart-column',preview:()=>'Read, copy, print or download a week',run:()=>{S.open({feature:'analytics'});openReport()}})
S.commands.register({id:'f09-csv',title:'Download this week as CSV',words:['csv','export csv','time report','spreadsheet','weekly report'],icon:'chart-column',preview:()=>fileName('time-report',S.week().from,'csv'),run:()=>exportCsv()})
window.exportTimeReport=()=>exportCsv()
window.generateWeeklyReport=()=>openReport()
window.downloadWeeklyReport=()=>exportText()
window.editWeeklyGoals=()=>act({dataset:{f09:'goals'}})
window.saveWeeklyGoalsFromModal=()=>{
 /** @param {string} id @returns {number} */
 const value=id=>parseInt((/** @type {HTMLInputElement|null} */(document.getElementById(id)))?.value||'',10)
 const next=Object.fromEntries(Object.entries({tasks:'editTasksGoal',sessions:'editSessionsGoal',streak:'editStreakGoal'}).map(([k,id])=>[k,value(id)]).filter(x=>+x[1]>0))
 if(Object.keys(next).length&&saveGoals(next).problem)return
 document.getElementById('weeklyGoalsModal')?.remove()
}
window.v7AddDeadline=()=>deadlineForm()
window.v7DeleteDeadline=deleteDeadline
S.f09={report,csv:reportCsv,text:reportText}
if(visible())draw()
else ui.prepare(()=>{if(!drawn)draw()})
})()
