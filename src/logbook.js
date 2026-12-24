// F10 Logs. The record checks sit above a searchable day-by-day timeline.
;(()=>{
const S=Study,ui=S.ui,kit=S.kit,P=S.planner,esc=ui.esc,host=S.host('F10')
if(!host)return
// Counts, runs, names and restore of sessions.
/** @type {any} */
const ledger=S.sessions
const DRAFTS='study_log_drafts_v1',DAILY='dailyReviews_v1',WEEKS='study_week_reviews_v1',CHECKS='study_log_checks_v1',DIST='distractions_v1'
const ASK=[['workedWell','What worked well this week?'],['improve','What can be improved?'],['focus','Next week’s focus']]
const DAILY_ASK=[['wentWell','reviewWentWell','What went well today?'],['toImprove','reviewToImprove','What to improve tomorrow?']]
const state={kind:'all',query:'',subject:'',date:'',days:14,open:null,edit:null,logIt:null,note:'',noteSubject:null,noteFor:null,week:null,editWeek:null,flash:null,flashing:0}
const list=key=>{const v=S.read(key,[]);return Array.isArray(v)?v:[]}
// Every word has to be there, in any order. Case and accents do not matter.
const finds=(text,query)=>{const low=ui.fold(text);return ui.fold(query).split(/\s+/).every(w=>low.includes(w))}
const clip=(text,n=40)=>{const t=String(text??'').replace(/\s+/g,' ').trim();return t.length>n?t.slice(0,n-1).trimEnd()+'…':t}
const quote=text=>'"'+clip(text)+'"'
const narrow=()=>matchMedia('(max-width:819px)').matches

// ---------- Dates and labels ----------

const today=()=>localDate()
const dayKey=ms=>localDate(new Date(ms))
const hm=ms=>new Date(ms).toTimeString().slice(0,5)
const time=ms=>new Date(ms).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
const startOf=(date,clock)=>S.parseDay(date).getTime()+P.mins(clock)*6e4
const dur=sec=>ui.hours(sec)
const exact=sec=>ui.hours(+sec||0)
const dayLabel=key=>key===today()?'Today, '+ui.date(key):key===P.addDays(today(),-1)?'Yesterday, '+ui.date(key):ui.date(key,{weekday:'short',day:'numeric',month:'short',...(key.slice(0,4)!==today().slice(0,4)&&{year:'numeric'})})
const weekOf=date=>S.week(S.parseDay(date))
const weekName=from=>ui.date(from,{day:'numeric',month:'short'})+' to '+ui.date(P.addDays(from,6),{day:'numeric',month:'short'})
const nameOf=b=>b.subjectId&&S.subjects.get(b.subjectId)?.code||b.title||b.activity||'Study block'
const dot=code=>'<i class="f10-dot" style="background:'+esc(S.subjects.color(code))+'" aria-hidden="true"></i>'
const source=s=>s.fromPlan?'Confirmed from plan':({log:'Logged',backfill:'Earlier record',cards:'Flashcards',srs:'Flashcards'})[s.source]||'Timer'
// The start names its own date when the session ended on the next day.
const startOn=s=>(dayKey(s.start)===S.sessions.day(s)?'':ui.date(dayKey(s.start))+', ')+time(s.start)
const rangeOf=s=>startOn(s)+' to '+time(S.sessions.end(s))
// The timer also writes each row to an older history, with the title the task had then.
// The history is indexed once for each stored text: by session id, and by subject and length for rows from before ids.
const lengthKey=(subject,sec)=>subject+'|'+Math.round(sec)
let timerIndex={raw:/** @type {string|null|undefined} */(undefined),all:[],bySid:new Map(),byLength:new Map()}
function timerHistoryIndex(){
 const raw=localStorage.getItem('timerHistory_v1')
 if(raw===timerIndex.raw)return timerIndex
 const all=list('timerHistory_v1').filter(Boolean),bySid=new Map(),byLength=new Map()
 for(const h of all){
  if(h.sid){bySid.set(h.sid,h);continue}
  const key=lengthKey(h.subject,h.duration),near=byLength.get(key)
  if(near)near.push({h,at:new Date(h.timestamp).getTime()});else byLength.set(key,[{h,at:new Date(h.timestamp).getTime()}])
 }
 return timerIndex={raw,all,bySid,byLength}
}
function timerRow(s,free=(/** @type {any} */_)=>true){
 const{bySid,byLength}=timerHistoryIndex()
 if(bySid.has(s.id))return bySid.get(s.id)
 const end=S.sessions.end(s),last=Math.max(end,s.createdAt||0),near=[]
 for(let n=-1;n<=1;n++)for(const x of byLength.get(lengthKey(s.subject,s.durationSec+n))||[])if(x.at>=end-5000&&x.at<=last+5000&&free(x))near.push(x)
 return near.sort((a,b)=>a.at-b.at)[0]?.h
}
const taskOf=s=>{
 const t=s.taskId!=null&&todos.find(t=>String(t.id)===String(s.taskId))
 if(t)return t.task
 const old=s.taskText||(s.taskId!=null&&timerRow(s)?.task)||''
 return s.taskId==null?old:old&&old!=='Focus session'?'Removed task: '+old:'Removed task'
}
const examName=x=>[x.subject,x.name].filter(Boolean).join(' ')
const examText=s=>{
 const x=exams.find(e=>String(e.id)===String(s.examId)),t=x?.topics?.find(t=>t.id===s.topicId)
 return x?examName(x)+(t?', '+t.name:''):s.examId!=null?'Removed exam':''
}
const field=(label,html,cls='')=>'<label class="f10-field '+cls+'"><span>'+esc(label)+'</span>'+html+'</label>'
const input=(name,type,value,attrs='')=>'<input class="fx-input" name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'>'
const select=(name,options,attrs='')=>'<select class="fx-input" name="'+name+'" '+attrs+'>'+options+'</select>'
const options=(rows,value)=>rows.map(([v,l])=>'<option value="'+esc(v)+'"'+(String(v)===String(value??'')?' selected':'')+'>'+esc(l)+'</option>').join('')
const lastSubject=()=>{const s=S.sessions.list().filter(x=>x.source!=='backfill').sort((a,b)=>b.createdAt-a.createdAt)[0]||S.sessions.list()[0];return s?.subject||S.subjects.list()[0]?.code||'Other'}

// ---------- Record checks ----------

const switches=()=>({missed:true,overlap:true,long:true,...settings.logChecks})
const answered=()=>new Set(list(CHECKS).filter(c=>c.action!=='logged').map(c=>c.id))
function missedBlocks(done){
 const rows=S.sessions.list(),out=[],now=Date.now()
 // Days before the first record are left alone, so a new timetable raises nothing.
 const first=rows.reduce((a,s)=>S.sessions.day(s)<a?S.sessions.day(s):a,'9999')
 for(let n=0;n<7;n++){
  const date=P.addDays(today(),-n),base=S.parseDay(date).getTime()
  if(date<first)break
  for(const b of P.on(date).blocks){
   if(!P.studies(b))continue
   const from=base+b.start*6e4,to=base+b.end*6e4,key='unlogged:'+date+':'+b.id
   if(to>now||done.has(key)||P.outcome(date,b.id).followed!==null)continue
   let covered=0,same=false
   for(const s of rows){
    const overlap=Math.min(to,S.sessions.end(s))-Math.max(from,s.start)
    if(overlap<=0)continue
    covered+=overlap
    if(b.subjectId&&s.subjectId===b.subjectId)same=true
   }
   if(!same&&covered<(to-from)/2)out.push({type:'missed',key,date,block:b,from,to})
  }
 }
 return out
}
function checks(){
 const on=switches(),done=answered(),out=on.missed?missedBlocks(done):[]
 const since=P.addDays(today(),-6),all=S.sessions.list().filter(s=>s.source!=='backfill'),recent=all.filter(s=>S.sessions.day(s)>=since)
 if(on.overlap)for(let i=0;i<recent.length;i++)for(let j=i+1;j<recent.length;j++){
  const a=recent[i],b=recent[j],sec=Math.round((Math.min(S.sessions.end(a),S.sessions.end(b))-Math.max(a.start,b.start))/1000)
  const key='overlap:'+[a.id,b.id].sort().join(':')
  if(sec>60&&!done.has(key))out.push({type:'overlap',key,a:b,b:a,sec})
 }
 if(on.long)for(const s of recent){
  const others=all.filter(x=>x.subjectId===s.subjectId&&x.id!==s.id).map(x=>x.durationSec).sort((a,b)=>a-b),key='long:'+s.id
  if(others.length<5||done.has(key))continue
  const mid=Math.floor(others.length/2),median=others.length%2?others[mid]:(others[mid-1]+others[mid])/2
  if(s.durationSec>5400&&s.durationSec>median*3)out.push({type:'long',key,a:s,median})
 }
 return out
}
function mark(key,action){S.write(CHECKS,[...list(CHECKS).filter(c=>c.id!==key),{id:key,action,at:Date.now()}])}
const short=s=>s.subject+', '+ui.date(dayKey(s.start))+' at '+time(s.start)
const checkName=c=>c.type==='missed'?nameOf(c.block)+' planned '+ui.date(c.date)+' at '+time(c.from):c.type==='overlap'?c.a.subject+' and '+c.b.subject+' overlap on '+ui.date(S.sessions.day(c.a)):ledger.name(c.a)
function checkRow(c){
 const btn=(label,act,id,kind='')=>kit.button(label,{kind,small:true,attrs:{'data-act':act,'data-key':c.key,...(id&&{'data-sid':id})}})
 let text,actions,extra=''
 if(c.type==='missed'){
  text='<strong>'+esc(nameOf(c.block))+'</strong> was planned '+esc(time(c.from))+' to '+esc(time(c.to))+', nothing logged<span class="fx-meta">'+esc(dayLabel(c.date))+'</span>'
  if(state.logIt?.key===c.key){
   actions=''
   extra='<form class="f10-form f10-logit" data-form="logit" data-key="'+esc(c.key)+'">'+field('Start',input('start','time',state.logIt.start,'required'))+field('Minutes',input('minutes','number',state.logIt.minutes,'min="1" max="1440" required'))+
    '<div class="fx-actions"><button type="submit" class="fx-btn primary" data-save>Save</button>'+kit.button('Cancel',{kind:'quiet',attrs:{'data-act':'logit-cancel'}})+'</div><p class="st-error" role="alert">'+esc(state.logIt.error||'')+'</p></form>'
  }else actions=btn('Log it','logit',null,'primary')+btn('Didn’t study','missed')+btn('Ignore','ignore',null,'quiet')
 }else if(c.type==='overlap'){
  text='<strong>'+esc(c.a.subject)+'</strong> and <strong>'+esc(c.b.subject)+'</strong> overlap by '+esc(dur(c.sec))+'<span class="fx-meta">'+esc(dayLabel(S.sessions.day(c.a)))+', '+esc(startOn(c.a))+' and '+esc(startOn(c.b))+'</span>'
  actions=btn('Correct '+time(c.a.start),'correct',c.a.id)+btn('Correct '+time(c.b.start),'correct',c.b.id)+btn('Ignore','ignore',null,'quiet')
 }else{
  text='<strong>'+esc(c.a.subject)+'</strong> ran '+esc(dur(c.a.durationSec))+', and it is usually '+esc(dur(c.median))+'<span class="fx-meta">'+esc(dayLabel(S.sessions.day(c.a)))+' at '+esc(startOn(c.a))+'</span>'
  actions=btn('Correct','correct',c.a.id)+btn('It is right','ignore',null,'quiet')
 }
 return'<li class="f10-check" data-id="'+esc(c.key)+'"><div class="grow">'+text+'</div>'+(actions?'<div class="fx-actions">'+actions+'</div>':'')+extra+'</li>'
}
let allChecks=false
/** @type {HTMLElement|null} */
let chooser=null
function checkPanel(){
 const found=checks()
 if(!found.length)return''
 const shown=allChecks||found.length<6?found:found.slice(0,4)
 return kit.panel('<ul class="fx-list">'+shown.map(checkRow).join('')+'</ul>'+(found.length>shown.length?kit.button(ui.plural(found.length-shown.length,'more item'),{kind:'quiet',small:true,attrs:{'data-act':'all-checks'}}):''),
  {title:'Check your record',actionsHtml:kit.badge(String(found.length),'warn')+kit.button('Choose checks',{kind:'quiet',small:true,attrs:{'data-act':'choose-checks'}}),cls:'f10-checks'})
}
const switchList=()=>[['missed','Planned study with nothing logged'],['overlap','Sessions that overlap'],['long','Sessions far longer than usual']]
 .map(([k,label])=>'<label class="f10-switch"><input type="checkbox" data-switch="'+k+'"'+(switches()[k]?' checked':'')+'><span>'+esc(label)+'</span></label>').join('')
function saveLogIt(form){
 const c=checks().find(x=>x.key===form.dataset.key);if(!c)return draw()
 const clock=form.elements.start.value,min=+form.elements.minutes.value,start=clock?startOf(c.date,clock):NaN
 const problem=!clock?'Enter a start time':!(min>0&&min<=1440)?'Use 1 to 1440 minutes':start+min*6e4>Date.now()+6e4?'A session cannot be in the future':''
 if(problem){state.logIt={...state.logIt,start:clock,minutes:form.elements.minutes.value,error:problem};return draw()}
 const code=S.subjects.get(c.block.subjectId)?.code||'Other'
 let row
 const done=S.undo.run(dur(min*60)+' logged for '+code,()=>{
  row=S.sessions.add(/** @type {any} */({subject:code,durationSec:min*60,start,source:'log',fromPlan:true,blockId:c.block.id}))
  mark(c.key,'logged')
 })
 if(refused(done)){state.logIt={...state.logIt,start:clock,minutes:form.elements.minutes.value,error:NO_ROOM};return draw()}
 state.logIt=null
 state.flash='session:'+row.id
}

// ---------- Notices and focus ----------

// A full browser refuses the whole action and its notice says so. The form then keeps its text.
const NO_ROOM='Not saved, because this browser has no storage left.'
const refused=done=>!done.ok&&!!done.problem

// A second button on the newest notice leads to the record it names.
function offerOn(label,run){
 const notice=[...document.querySelectorAll('#toastContainer .toast')].at(-1),undo=notice?.querySelector('.toast-action')
 if(!undo)return
 const b=document.createElement('button')
 b.type='button';b.className=undo.className;b.textContent=label
 b.onclick=e=>{e.stopPropagation();notice.remove();run()}
 undo.before(b)
}
const rowsShown=()=>/** @type {HTMLElement[]} */([...host.querySelectorAll('.f10-timeline .f10-item[data-ref]')])
const nextTo=ref=>{const refs=rowsShown().map(x=>x.dataset.ref),i=refs.indexOf(ref);return i<0?[]:[refs[i+1],refs[i-1]].filter(Boolean)}
// Focus goes to the first of these rows that is there, else to the search or note field.
function land(refs){
 if(!visible())return
 const el=refs.map(x=>host.querySelector('.f10-timeline [data-ref="'+CSS.escape(x)+'"]')).find(Boolean)||host.querySelector('[name=query]')||host.querySelector('[name=f10note]')
 if(el instanceof HTMLElement)el.focus()
}
const lost=()=>!document.activeElement||document.activeElement===document.body

// ---------- Log time sheet ----------

function openLog(prefill={}){
 const now=Date.now(),date=prefill.date||today()
 const subject=prefill.subjectId?S.subjects.get(prefill.subjectId)?.code:prefill.subject||lastSubject()
 let typed=!!prefill.start,sheet
 const from=document.body.dataset.activeSub
 const tasks=[['','No task'],...todos.filter(t=>!t.completed&&!t.archived||String(t.id)===String(prefill.taskId)).map(t=>[t.id,t.task+(t.subject?' · '+t.subject:'')])]
 const html='<form class="f10-form f10-log" novalidate>'+
  '<fieldset class="f10-wide"><legend>Length</legend><div class="f10-presets">'+[25,30,40,45,60,90].map(n=>'<button type="button" class="fx-btn small" data-min="'+n+'" aria-pressed="false">'+n+'m</button>').join('')+
  input('minutes','number',prefill.minutes||'','min="1" max="1440" aria-label="Length in minutes" placeholder="Minutes"')+'</div></fieldset>'+
  field('Subject',select('subject',ui.subjectOptions(subject)),'f10-wide')+
  '<fieldset class="f10-wide"><legend>Day</legend><div class="f10-presets"><button type="button" class="fx-btn small" data-day="0" aria-pressed="false">Today</button><button type="button" class="fx-btn small" data-day="-1" aria-pressed="false">Yesterday</button>'+
  input('date','date',date,'max="'+today()+'" aria-label="Date"')+'</div></fieldset>'+
  field('Start time',input('start','time',prefill.start||''))+
  field('Task',select('task',options(tasks,prefill.taskId)))+
  field('Note',input('note','text','','maxlength="500" placeholder="Optional"'),'f10-wide')+
  '<p class="f10-wide fx-note" data-hint></p><p class="f10-wide st-error" role="alert" data-error></p></form>'
 const form=()=>sheet.body.querySelector('form')
 const read=()=>{
  const f=form(),min=+f.elements.minutes.value,d=f.elements.date.value
  if(!typed)f.elements.start.value=d===today()&&min>0?hm(now-min*6e4):''
  const clock=f.elements.start.value
  // An untouched start means the session ended just now.
  const start=!typed&&d===today()&&min>0?now-min*6e4:d&&clock?startOf(d,clock):NaN
  return{min,date:d,clock,start}
 }
 const sync=()=>{
  const{min,date:d,start}=read(),f=form()
  for(const b of f.querySelectorAll('[data-min]'))b.setAttribute('aria-pressed',String(+b.dataset.min===min))
  for(const b of f.querySelectorAll('[data-day]'))b.setAttribute('aria-pressed',String(P.addDays(today(),+b.dataset.day)===d))
  const hit=min>0&&Number.isFinite(start)&&S.sessions.list().find(s=>s.start<start+min*6e4-6e4&&S.sessions.end(s)>start+6e4)
  const hint=f.querySelector('[data-hint]')
  hint.textContent=hit?'Overlaps '+hit.subject+', '+time(hit.start)+' to '+time(S.sessions.end(hit))+'. You can still save.':!typed&&d===today()&&min>0?'Ends just now.':''
  hint.classList.toggle('fx-warn',!!hit)
  f.querySelector('[data-error]').textContent=''
 }
 const save=()=>{
  const{min,date:d,start}=read(),f=form()
  const problem=!(min>0&&min<=1440)?'Enter a length from 1 to 1440 minutes':!d?'Choose a day':!Number.isFinite(start)?'Enter a start time':start+min*6e4>Date.now()+6e4?'A session cannot be in the future':''
  if(problem){f.querySelector('[data-error]').textContent=problem;return f.elements[problem.startsWith('Enter a length')?'minutes':problem.includes('day')?'date':'start'].focus()}
  const code=f.elements.subject.value,task=todos.find(t=>String(t.id)===f.elements.task.value),note=f.elements.note.value.trim()
  let row
  const label=dur(min*60)+' logged for '+code
  const done=S.undo.run(label,()=>{row=S.sessions.add(/** @type {any} */({subject:code,durationSec:min*60,start,source:'log',taskId:task?.id,note,examId:prefill.examId,topicId:prefill.topicId,blockId:prefill.blockId,fromPlan:prefill.fromPlan}))})
  if(refused(done)){f.querySelector('[data-error]').textContent=NO_ROOM;return}
  sheet.close()
  state.flash='session:'+row.id
  Object.assign(state,{kind:'all',query:'',subject:'',date:''})
  state.days=Math.max(state.days,ui.daysTo(d)*-1+2)
  draw()
  const next=d<today()?{label:'Weekly review',run:()=>showReview(weekOf(d).from)}:from!=='logs'?{label:'Open',run:()=>S.open({kind:'session',id:row.id})}:null
  if(next)offerOn(next.label,next.run)
 }
 sheet=ui.sheet({title:'Log time',content:html,actions:[{label:'Cancel'},{label:'Save',primary:true,run:save}]})
 const f=form()
 f.addEventListener('input',e=>{if(e.target.name==='start')typed=!!e.target.value;if(e.target.name==='date'&&!typed)f.elements.start.value='';sync()})
 f.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return
  if(b.dataset.min)f.elements.minutes.value=b.dataset.min
  if(b.dataset.day)f.elements.date.value=P.addDays(today(),+b.dataset.day)
  sync()
 })
 f.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName!=='BUTTON'){e.preventDefault();save()}})
 f.addEventListener('submit',e=>e.preventDefault())
 sync()
 ;(f.elements.minutes.value?sheet.el.querySelector('footer .primary'):f.querySelector('[data-min]')).focus()
 return sheet
}

// ---------- Correcting a session ----------

const valuesOf=s=>({subject:s.subject,date:dayKey(s.start),start:hm(s.start),minutes:String(Math.round(s.durationSec/60)||''),task:s.taskId??'',exam:s.examId?String(s.examId)+(s.topicId?'|'+s.topicId:''):'',rating:s.rating??'',note:s.note??''})
function correctForm(s,v){
 // A link to a removed record stays until another choice is saved.
 const keep=(rows,value,label)=>{if(value&&!rows.some(([id])=>String(id)===String(value)))rows.push([value,label]);return rows}
 const tasks=[['','No task'],...todos.filter(t=>!t.archived||String(t.id)===String(s.taskId)).map(t=>[t.id,t.task+(t.subject?' · '+t.subject:'')])]
 const topics=[['','No exam'],...exams.flatMap(x=>[[x.id,examName(x)],...(x.topics||[]).filter(t=>t.id).map(t=>[x.id+'|'+t.id,examName(x)+': '+t.name])])]
 return'<form class="f10-form" data-form="correct" data-sid="'+esc(s.id)+'" novalidate>'+
  field('Minutes',input('minutes','number',v.minutes,'min="1" max="1440" data-first'+(v.minutes?'':' placeholder="Under 1"')))+field('Subject',select('subject',ui.subjectOptions(v.subject,{add:false})))+
  field('Day',input('date','date',v.date,'max="'+today()+'"'))+field('Start',input('start','time',v.start))+
  field('Task',select('task',options(keep(tasks,String(s.taskId??''),taskOf(s)),v.task)))+field('Exam or topic',select('exam',options(keep(topics,valuesOf(s).exam,'Removed exam or topic'),v.exam)))+
  field('Rating',select('rating',options([['','Not rated'],...[1,2,3,4,5].map(n=>[n,n+' of 5'])],v.rating)))+
  field('Note',input('note','text',v.note,'maxlength="500"'),'f10-wide')+
  '<p class="f10-wide st-error" role="alert" data-error></p>'+
  '<div class="f10-wide fx-actions"><button type="submit" class="fx-btn primary">Save correction</button>'+kit.button('Cancel',{kind:'quiet',attrs:{'data-act':'correct-cancel'}})+'</div></form>'
}
function saveCorrection(form){
 const s=S.sessions.get(form.dataset.sid);if(!s)return{ok:false,problem:'This item was removed'}
 const v=Object.fromEntries(Object.keys(valuesOf(s)).map(k=>[k,form.elements[k].value])),was=valuesOf(s),changed=k=>String(v[k])!==String(was[k])
 const fields={},min=+v.minutes
 if(changed('minutes')&&!(min>0&&min<=1440))return{ok:false,problem:'Use 1 to 1440 minutes'}
 if(!v.date||!v.start)return{ok:false,problem:'Enter the day and start time'}
 if(changed('minutes'))fields.durationSec=Math.round(min*60)
 if(changed('date')||changed('start'))fields.start=startOf(v.date,v.start)
 if((fields.start??s.start)+(fields.durationSec??s.durationSec)*1000>Date.now()+6e4)return{ok:false,problem:'A session cannot be in the future'}
 if(changed('subject'))fields.subject=v.subject
 if(changed('task'))fields.taskId=todos.find(t=>String(t.id)===v.task)?.id??null
 if(changed('exam')){const[exam,topic]=v.exam.split('|');fields.examId=exams.find(x=>String(x.id)===exam)?.id??null;fields.topicId=topic||null}
 if(changed('rating'))fields.rating=v.rating?+v.rating:null
 if(changed('note'))fields.note=v.note.trim()
 if(!Object.keys(fields).length)return{ok:true}
 state.flash='session:'+s.id
 return S.sessions.correct(s.id,fields)
}
let sheetFor=null
function startCorrect(id){
 const s=S.sessions.get(id);if(!s)return showToast('This item was removed','info')
 if(narrow()){
  sheetFor=ui.sheet({title:'Correct session',content:correctForm(s,valuesOf(s)),onClose:()=>sheetFor=null,actions:[{label:'Remove session',danger:true,run:()=>{if(!sheetFor)return;sheetFor.close();removeSession(id)}}]})
  const form=sheetFor.body.querySelector('form')
  form.addEventListener('submit',e=>{e.preventDefault();if(!sheetFor)return;const r=saveCorrection(form);if(r.ok){sheetFor.close();draw()}else form.querySelector('[data-error]').textContent=r.problem})
  form.querySelector('[data-act]').onclick=()=>sheetFor?.close()
  form.elements.minutes.focus();form.elements.minutes.select()
  return
 }
 reveal(s)
 state.open=id;state.edit={id,values:valuesOf(s)}
 draw()
 const el=host.querySelector('[data-form="correct"] [name="minutes"]')
 if(el){el.focus({preventScroll:true});el.select();el.closest('.f10-item').scrollIntoView({block:'nearest'})}
}
function removeSession(id){
 const near=nextTo('session:'+id)
 const done=S.sessions.remove(id)
 if(!refused(done)){state.open=null;state.edit=null}
 draw();land(refused(done)?['session:'+id]:near)
}
function restoreSession(id){
 if(!ledger.restore(id).ok)return showToast('This session already counts','info')
 state.flash='session:'+id
 draw();land(['session:'+id])
}
// Filters that would hide a record are cleared before it is shown.
function reveal(s){
 if(host.querySelector('[data-session="'+CSS.escape(s.id)+'"]'))return
 Object.assign(state,{kind:'all',query:'',subject:'',date:''})
 state.days=Math.max(state.days,buildDays().findIndex(d=>d.key===S.sessions.day(s))+1)
}

// ---------- Notes ----------

const saveNotes=()=>saveQuickNotes()
const noteDay=n=>localDate(new Date(n.createdAt))
// The filters that keep a note off the page, as {key, name, clear}.
const hiding=n=>[
 state.kind!=='all'&&state.kind!=='notes'&&{key:'kind',name:KINDS[state.kind][2]+' view',clear:'all'},
 state.subject&&n.subject!==state.subject&&{key:'subject',name:state.subject+' filter',clear:''},
 state.date&&noteDay(n)!==state.date&&{key:'date',name:ui.date(state.date)+' filter',clear:''},
 state.query.trim()&&!finds(n.text+' '+n.subject,state.query)&&{key:'query',name:'search '+quote(state.query),clear:''}].filter(Boolean)
const hidText=by=>by.length?'. The '+by.map(x=>x.name).join(' and the ')+(by.length>1?' hide it':' hides it'):''
function showNote(id){
 const n=quickNotes.find(n=>String(n.id)===String(id));if(!n)return showToast('This note was removed','info')
 if(!visible())return S.open({kind:'note',id})
 for(const x of hiding(n))state[x.key]=x.clear
 if(!n.pinned)state.days=Math.max(state.days,buildDays().findIndex(d=>d.key===noteDay(n))+1)
 state.flash='note:'+id
 draw();land(['note:'+id])
 host.querySelector('[data-ref="'+CSS.escape('note:'+id)+'"]')?.scrollIntoView({block:'center',behavior:studyReduced()?'auto':'smooth'})
}
const subjectIdOf=code=>{const r=S.subjects.resolve(code);return r.match==='exact'?r.id:undefined}
const noteSubject=()=>state.noteSubject??quickNotes.slice().sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt))[0]?.subject??'General'
const noteSubjects=value=>'<option value="General"'+(value==='General'?' selected':'')+'>General</option>'+ui.subjectOptions(value==='General'?'':value,{add:false})
function saveNote(){
 const legacy=/** @type {HTMLTextAreaElement} */(document.getElementById('quickNotesInput'))
 const text=(state.note||legacy?.value||'').trim()
 if(!text){showToast('Please enter a note','warning');host.querySelector('[name="f10note"]')?.focus();return}
 const session=state.noteFor&&S.sessions.get(state.noteFor),subject=session?session.subject:noteSubject()
 const id=Math.max(Date.now(),...quickNotes.map(n=>+n.id+1||0))
 const note={id,text:text.slice(0,2000),subject,createdAt:new Date().toISOString(),...(subjectIdOf(subject)&&{subjectId:subjectIdOf(subject)})}
 const by=hiding(note)
 const done=S.undo.run('Note saved',()=>{
  quickNotes.unshift(note);saveNotes()
  if(session)S.links.add('note-link',{kind:'note',id},{kind:'session',id:session.id})
 },{message:'Note saved'+hidText(by)})
 if(refused(done))return
 state.note='';state.noteFor=null;state.flash='note:'+id
 const box=/** @type {HTMLTextAreaElement} */(host.querySelector('[name="f10note"]'))
 if(box)box.value=''
 if(legacy)legacy.value=''
 if(by.length)offerOn('Show',()=>showNote(id))
 draw()
}
const patchNote=(id,fields,label)=>S.undo.run(label,()=>{
 const note=quickNotes.find(n=>String(n.id)===String(id));if(!note)return
 Object.assign(note,fields,{editedAt:Date.now()})
 saveNotes()
})
// An edit made in place can move a note out of the filters. The notice says so and leads back to it.
function editNote(id,fields,message){
 const near=nextTo('note:'+id)
 patchNote(id,fields,message)
 const n=quickNotes.find(n=>String(n.id)===String(id)),by=n&&visible()?hiding(n):[]
 showToast(message+hidText(by),'success')
 if(!by.length)return
 setTimeout(()=>{offerOn('Show',()=>showNote(id));if(stale)draw();if(lost())land(near)})
}
function removeNote(id){
 const i=quickNotes.findIndex(n=>String(n.id)===String(id));if(i<0)return
 const near=nextTo('note:'+id)
 const done=S.undo.run('Note '+quote(quickNotes[i].text)+' removed',()=>{quickNotes.splice(i,1);saveNotes()})
 if(visible()){draw();land(refused(done)?['note:'+id]:near)}
}
const startEdit=(id,part)=>{const el=host.querySelector('[data-edit="'+CSS.escape('note:'+id+':'+part)+'"]');if(el)ui.edit(el)}
S.ui.editable('note',{
 text:{label:'Note',type:'textarea',maxlength:2000,required:true,get:id=>quickNotes.find(n=>String(n.id)===id)?.text,set:(id,v)=>editNote(id,{text:v},'Note '+quote(v)+' changed')},
 subject:{label:'Note subject',type:'select',get options(){return[['General','General'],...S.subjects.list().map(x=>[x.code,x.code]),['Other','Other']]},get:id=>quickNotes.find(n=>String(n.id)===id)?.subject,
  set:(id,v)=>editNote(id,{subject:v,subjectId:subjectIdOf(v)},'Note '+quote(quickNotes.find(n=>String(n.id)===id)?.text)+' moved to '+v)}
})
const linkedSession=id=>S.links.for('note',id).some(l=>l.other.kind==='session')
// A note written during a session, or within 10 minutes after it, offers that link.
function offer(note,sessions){
 if(linkedSession(note.id))return null
 const at=new Date(note.createdAt).getTime()
 const s=sessions.find(s=>at>=s.start&&at<=S.sessions.end(s)+6e5)
 return s&&!S.links.dismissed('note-link:'+note.id+':'+s.id)?s:null
}
function composer(){
 const s=state.noteFor&&S.sessions.get(state.noteFor)
 return kit.panel('<form class="f10-compose" data-form="note"><textarea class="fx-input" name="f10note" data-draft="note" rows="2" maxlength="2000" aria-label="New note" placeholder="Write a note">'+esc(state.note)+'</textarea>'+
  '<div class="f10-composeBar">'+(s?'<span class="st-chip"><button type="button" data-open="session:'+esc(s.id)+'"><small>Linked to</small> '+esc(short(s))+'</button><button type="button" data-act="unfor" aria-label="Remove link">×</button></span>':select('noteSubject',noteSubjects(noteSubject()),'aria-label="Note subject"'))+
  '<small class="fx-note" data-count>'+state.note.length+' / 2000</small><button type="submit" class="fx-btn" data-save="note">Save note</button></div></form>',{cls:'f10-composer'})
}
function linkSheet(noteId){
 const has=new Set(S.links.for('note',noteId).map(l=>l.other.kind+':'+l.other.id))
 const groups=[['session',S.sessions.list().slice(0,60)],['task',todos.filter(t=>!t.archived)],['topic',S.records.topic.list()],['card',S.records.card.list()]]
 const all=groups.flatMap(([kind,rows])=>rows.filter(x=>x.id!=null&&!has.has(kind+':'+x.id)).map(x=>({kind,id:x.id,label:S.records[kind].label,title:String(kind==='session'?short(x)+', '+dur(x.durationSec):S.records[kind].title(x))})))
 const sheet=ui.sheet({title:'Link note',content:'<input type="search" class="fx-input" aria-label="Find a session, task, topic or card" placeholder="Find a session, task, topic or card"><ul class="fx-list f10-pick"></ul>'})
 const box=sheet.body.querySelector('input'),ul=sheet.body.querySelector('ul')
 const show=()=>{
  const q=box.value.trim(),hits=all.filter(x=>finds(x.label+' '+x.title,q))
  const shown=q?hits.slice(0,40):['session','task','topic','card'].flatMap(k=>hits.filter(x=>x.kind===k).slice(0,6))
  ul.innerHTML=shown.map(x=>'<li><button type="button" class="f10-option" data-pick="'+esc(x.kind+':'+x.id)+'"><small>'+esc(x.label)+'</small><span>'+esc(x.title)+'</span></button></li>').join('')||'<li class="fx-note">Nothing to link matches</li>'
 }
 box.addEventListener('input',show)
 ul.addEventListener('click',e=>{
  const b=e.target.closest('[data-pick]');if(!b)return
  const[kind,...id]=b.dataset.pick.split(':'),hit=all.find(x=>x.kind===kind&&String(x.id)===id.join(':'))
  sheet.close()
  S.links.add('note-link',{kind:'note',id:quickNotes.find(n=>String(n.id)===String(noteId))?.id??noteId},{kind,id:hit.id})
  draw()
 })
 show();box.focus()
}

// ---------- Review drafts ----------

// Typed answers that are not saved yet, by week and by date. They stay on this device.
// Storage holds them for every open tab, and each change is merged into it field by field.
// `held` has the fields that this tab could not store.
const held={week:{},daily:{}}
const ASKED={week:ASK,daily:DAILY_ASK}
const savedAnswers=(kind,key)=>{const row=kind==='week'?weekRow(key)?.answers:dailyFor(key);return Object.fromEntries(ASKED[kind].map(([k])=>[k,row?.[k]||'']))}
const differs=(a,b,keys)=>keys.some(([k])=>String(a?.[k]||'').trim()!==String(b?.[k]||'').trim())
let lastRead={raw:/** @type {string|null} */(null),week:{},daily:{}}
function kept(){
 // Clearing all data removes the reviews, which marks these drafts as gone too.
 const raw=localStorage.getItem(DAILY)===null?null:localStorage.getItem(DRAFTS)
 if(raw!==lastRead.raw){const v=raw===null?null:S.read(DRAFTS,null);lastRead={raw,week:v?.week||{},daily:v?.daily||{}}}
 return lastRead
}
const draftKeys=kind=>Object.keys({...kept()[kind],...held[kind]})
const draftFor=(kind,key)=>{const own=held[kind][key],was=kept()[kind][key];return own?{...(was||savedAnswers(kind,key)),...own}:was}
const unsaved=from=>{const draft=draftFor('week',from);return!!draft&&differs(draft,savedAnswers('week',from),ASK)}
// A draft that equals the saved answers goes away. False means that the browser had no room.
function storeDrafts(kind='',key=''){
 const next={week:{...kept().week},daily:{...kept().daily}}
 const put=()=>{
  if(!Object.keys(next.week).length&&!Object.keys(next.daily).length)return localStorage.removeItem(DRAFTS)
  if(localStorage.getItem(DAILY)===null)S.write(DAILY,[])
  localStorage.setItem(DRAFTS,JSON.stringify(next))
 }
 try{
  if(kind){delete next[kind][key];put()}
  for(const k of ['week','daily']){
   for(const x of Object.keys(held[k]))next[k][x]={...(next[k][x]||savedAnswers(k,x)),...held[k][x]}
   for(const x of Object.keys(next[k]))if(!differs(next[k][x],savedAnswers(k,x),ASKED[k]))delete next[k][x]
  }
  put()
  held.week={};held.daily={}
  return true
 }catch{return false}
}
function putDraft(kind,key,fields){held[kind][key]={...held[kind][key],...fields};return storeDrafts()}
function dropDraft(kind,key){delete held[kind][key];return storeDrafts(kind,key)}
const HELD_NOTE='Not saved, and this browser has no storage left. Your answers stay only while this page is open.'
// Another tab may have written these answers. The field being typed in keeps its text.
const typingIn=el=>el===document.activeElement&&document.hasFocus()
function fillWeek(from,all=true){
 const now=draftOf(from)
 for(const el of /** @type {NodeListOf<HTMLTextAreaElement>} */(host.querySelectorAll('[data-draft=week][data-week="'+from+'"]')))if((all||!typingIn(el))&&el.value!==(now[el.name]||''))el.value=now[el.name]||''
}

// ---------- Daily reviews ----------

const dailyFor=date=>list(DAILY).filter(r=>r.date===date).at(-1)
// The time of a day is the sum of its sessions, as in the timeline. A day from before sessions has only its stored total.
const dayFacts=date=>{
 const only=!S.sessions.list({from:date,to:date,removed:true}).length&&(+dailyHistory.find(d=>d.date===date)?.hours||0)*3600
 return dur(only||S.sessions.total({from:date,to:date}))+' studied'+(only?' (day total only)':' in '+ui.plural(ledger.count({from:date,to:date}),'session'))+', '+ui.plural(todos.filter(t=>t.completed&&t.completedAt&&localDate(new Date(t.completedAt))===date).length,'task')+' done'
}
let daily=null
const dailyName=date=>'Daily review for '+ui.date(date)
const draftText=at=>'Draft'+(at?' from '+ui.date(dayKey(at))+' at '+time(at):'')+', not saved yet.'
let keptNotice
function openDaily(date=today()){
 if(daily)return
 keptNotice?.remove()
 const origin=document.activeElement,review=dailyFor(date),draft=draftFor('daily',date),from=draft||review
 const sheet=ui.sheet({title:'Daily review',onClose:()=>{
   const kept=daily.typed&&!daily.saved&&draftFor('daily',date),lost=!!held.daily[date]
   daily=null
   if(origin instanceof HTMLElement&&origin.isConnected&&origin!==document.body)origin.focus()
   else{
    const back=visible()?host.querySelector('.fx-head [data-act=daily]'):document.querySelector('.v8-show h2')
    if(back instanceof HTMLElement){if(!back.matches('button'))back.tabIndex=-1;back.focus({preventScroll:true})}
   }
   if(kept){showToast(dailyName(date)+(lost?' has no room to be stored. It stays only while this page is open':' is kept as a draft'),lost?'warning':'info',{label:'Continue',fn:()=>openDaily(date)});keptNotice=[...document.querySelectorAll('#toastContainer .toast')].at(-1)}
   schedule()
  },
  content:'<p class="f10-facts">'+esc(dayLabel(date)+' · '+dayFacts(date))+'</p><p class="fx-note f10-draft" data-draft-note'+(draft?'':' hidden')+'><span>'+esc(held.daily[date]?HELD_NOTE:draftText(draft?.at))+'</span> <button type="button" class="f10-link" data-discard>Discard draft</button></p>'+
   '<form class="f10-form">'+DAILY_ASK.map(([key,id,label])=>field(label,'<textarea class="fx-input" id="'+id+'" rows="3" maxlength="2000">'+esc(from?.[key]||'')+'</textarea>','f10-wide')).join('')+'</form>',
  actions:[review?{label:'Cancel'}:{label:date===today()?'Skip':'Cancel',run:()=>date===today()?window.skipDailyReview():daily.sheet.close()},{label:'Save review',primary:true,run:()=>window.saveDailyReview()}]})
 const first=sheet.body.querySelector('textarea'),note=/** @type {HTMLElement} */(sheet.body.querySelector('[data-draft-note]'))
 const box=id=>/** @type {HTMLTextAreaElement} */(sheet.body.querySelector('#'+id))
 const signs=()=>{
  const now=draftFor('daily',date),full=!!held.daily[date]
  if(!now)note.hidden=true
  else if(full)note.hidden=false
  note.classList.toggle('fx-warn',full)
  note.querySelector('span').textContent=full?HELD_NOTE:draftText(now?.at)
 }
 const sync=all=>{
  const now=draftFor('daily',date)||dailyFor(date)
  for(const[key,id]of DAILY_ASK)if((all||!typingIn(box(id)))&&box(id).value!==(now?.[key]||''))box(id).value=now?.[key]||''
  signs()
 }
 daily={sheet,date,typed:false,saved:false,sync}
 sheet.body.addEventListener('input',e=>{
  const field=DAILY_ASK.find(([,id])=>id===/** @type {HTMLElement} */(e.target).id);if(!field)return
  daily.typed=true
  putDraft('daily',date,{[field[0]]:box(field[1]).value,at:Date.now()})
  signs()
 })
 note.querySelector('button').onclick=()=>{
  const was=draftFor('daily',date)
  dropDraft('daily',date)
  sync(true);first.focus()
  showToast('Draft for '+ui.date(date)+' discarded','info',{label:'Undo',fn:()=>{
   putDraft('daily',date,was)
   if(sheet.el.isConnected){sync(true);note.hidden=false;first.focus()}else schedule()
  }})
 }
 signs()
 sheet.body.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();window.saveDailyReview()}})
 first.focus()
}
function saveDaily(){
 if(!daily)return openDaily()
 const{date,sheet}=daily,fields=Object.fromEntries(DAILY_ASK.map(([key,id])=>[key,sheet.body.querySelector('#'+id).value.trim()]))
 let flash=null
 const done=S.undo.run(dailyName(date)+' saved',()=>{
  // One review per day, also when another tab saved it first.
  const rows=list(DAILY),old=dailyFor(date)?.id
  if(old){S.write(DAILY,rows.map(r=>r.id===old?{...r,...fields,editedAt:Date.now()}:r));return}
  const row={id:S.uid('dr-'),date,...fields,timestamp:date+'T'+new Date().toTimeString().slice(0,8)}
  flash='daily:'+row.id
  S.write(DAILY,[...rows,row])
  // Undo gives the text back as a draft.
 },{also:()=>{if((fields.wentWell||fields.toImprove)&&!draftFor('daily',date))putDraft('daily',date,{...fields,at:Date.now()});daily?.sync()}})
 if(refused(done)){daily.typed=true;putDraft('daily',date,{...fields,at:Date.now()});daily.sync();return}
 daily.saved=true
 dropDraft('daily',date)
 sheet.close()
 if(date===today())asked(date)
 if(flash)state.flash=flash
 draw()
}
// The evening reminder leaves a day alone once it was saved or skipped.
function asked(date){prompted=date;try{localStorage.setItem('lastDailyReview',date)}catch{}}
let prompted=''
function promptDaily(){
 const box=/** @type {HTMLInputElement} */(document.getElementById('autoDailyReview'))
 if(!(settings.autoDailyReview??box?.checked??true))return
 const date=today()
 if(new Date().getHours()<21||prompted===date||localStorage.getItem('lastDailyReview')===date||dailyFor(date))return
 prompted=date
 setTimeout(()=>showToast('Ready to reflect on today?','info',{label:'Daily review',fn:()=>openDaily()}),5000)
}

// ---------- Weekly review ----------

const NONE={workedWell:'',improve:'',focus:''}
// A row that was never saved holds no totals. An older reader could leave an empty object in their place.
const isDraft=r=>r.savedAt===0&&!Number.isFinite(r.facts?.totalSec)
const weekRows=()=>list(WEEKS).filter(r=>r?.id).map(r=>({...r,answers:r.answers||{},facts:isDraft(r)?null:r.facts}))
const weekRow=from=>weekRows().find(r=>r.id===from)
const hasText=a=>!!a&&ASK.some(([k])=>a[k]?.trim())
function facts(from){
 const to=P.addDays(from,6),rows=S.sessions.list({from,to}),within=key=>key>=from&&key<=to
 const subjects=S.subjects.list().map(x=>({subjectId:x.id,subject:x.code,doneSec:rows.filter(s=>s.subjectId===x.id).reduce((n,s)=>n+s.durationSec,0),targetSec:Math.round(S.targets.week(from,x.id).hours*3600)})).filter(x=>x.doneSec||x.targetSec)
 let planned=0,followed=0,missed=0
 for(let date=from;date<=to&&date<=today();date=P.addDays(date,1))for(const b of P.on(date).blocks){
  if(!P.studies(b)||S.parseDay(date).getTime()+b.end*6e4>Date.now())continue
  planned++
  const hit=P.outcome(date,b.id).followed
  if(hit)followed++
  else if(hit===false)missed++
 }
 return{totalSec:rows.reduce((n,s)=>n+s.durationSec,0),targetSec:Math.round(S.targets.week(from).hours*3600),sessions:ledger.count({from,to}),days:new Set(rows.map(S.sessions.day)).size,
  tasksDone:todos.filter(t=>t.completed&&t.completedAt&&within(localDate(new Date(t.completedAt)))).length,
  subjects,planned,followed,missed,unlogged:planned-followed-missed,
  notes:quickNotes.filter(n=>within(localDate(new Date(n.createdAt)))).length,
  distractions:(S.read(DIST,{}).log||[]).filter(d=>within(localDate(new Date(d.time)))).length}
}
// An imported review can lack some saved totals. Today's records stand in for those.
const lacks=f=>!Number.isFinite(f?.totalSec)||!Number.isFinite(f.sessions)||!Array.isArray(f.subjects)
const savedFacts=r=>{
 if(!lacks(r.facts))return r.facts
 const now=facts(r.id)
 return{...now,...r.facts,totalSec:Number.isFinite(r.facts.totalSec)?r.facts.totalSec:now.totalSec,subjects:Array.isArray(r.facts.subjects)?r.facts.subjects:now.subjects}
}
const lackLine=r=>lacks(r.facts)?'<p class="fx-note">Some saved totals are missing here, so they come from your records today.</p>':''
function factsHtml(f){
 const behind=f.subjects.filter(x=>x.targetSec-x.doneSec>=1800).sort((a,b)=>(b.targetSec-b.doneSec)-(a.targetSec-a.doneSec))
 return'<div class="f10-stats">'+kit.stat('Studied',dur(f.totalSec),f.targetSec?'of '+dur(f.targetSec):'')+kit.stat('Days studied',String(f.days||0),'in '+ui.plural(f.sessions||0,'session'))+kit.stat('Tasks done',String(f.tasksDone||0))+
  (f.planned?kit.stat('Planned blocks',f.followed+' of '+f.planned,[f.missed&&f.missed+' missed',f.unlogged&&f.unlogged+' unlogged'].filter(Boolean).join(', ')||'followed'):'')+'</div>'+
  (behind.length?'<ul class="f10-short" aria-label="Short of target">'+behind.map(x=>'<li>'+dot(x.subject)+'<span>'+esc(x.subject)+'</span><span class="fx-num">'+esc(dur(x.targetSec-x.doneSec))+' short</span></li>').join('')+'</ul>':'')+
  (f.notes||f.distractions?'<p class="fx-note">'+esc([f.notes&&ui.plural(f.notes,'note'),f.distractions&&ui.plural(f.distractions,'distraction')].filter(Boolean).join(' and '))+' this week.</p>':'')
}
function sinceLine(row){
 if(!Number.isFinite(row.facts?.totalSec))return''
 const now=S.sessions.total({from:row.id,to:P.addDays(row.id,6)})
 return Math.abs(now-row.facts.totalSec)<60?'':'<p class="f10-since fx-warn">'+esc(exact(row.facts.totalSec))+' when saved, '+esc(exact(now))+' now</p>'
}
function proposals(from){
 if(!S.targets.accept)return''
 const next=P.addDays(from,7),rows=next>=S.week().from?S.targets.suggest(next):[]
 if(!rows.length)return''
 return'<div class="f10-proposals"><h4>Target changes for '+esc(next===S.week().from?'this week':'next week')+'</h4>'+rows.map(x=>{
  const code=S.subjects.get(x.subjectId).code
  const why=x.rule==='exam'?'Exam on '+ui.date(x.data.date):'Last three weeks: '+x.data.weeks.map(h=>dur(Math.round(h*3600))).join(', ')
  return'<div class="f10-proposal fx-proposed" data-ref="'+esc(x.key)+'"><div><strong>Suggested: '+esc(code)+' '+esc(dur(x.from*3600))+' to '+esc(dur(x.to*3600))+'</strong><small>'+esc(why)+'</small></div><div class="fx-actions">'+
   kit.button('Accept',{small:true,attrs:{'data-act':'accept','data-key':x.key,'data-week':next,'aria-label':'Accept '+code+' target'}})+kit.button('Not now',{kind:'quiet',small:true,attrs:{'data-act':'later','data-key':x.key,'data-week':next,'aria-label':'Not now for '+code}})+'</div></div>'
 }).join('')+'</div>'
}
const answerFields=(from,values)=>ASK.map(([k,label])=>field(label,'<textarea class="fx-input" name="'+k+'" data-draft="week" data-week="'+from+'" rows="2" maxlength="4000">'+esc(values?.[k]||'')+'</textarea>','f10-wide')).join('')
const draftOf=from=>draftFor('week',from)||weekRow(from)?.answers||{}
const draftLine=from=>held.week[from]?HELD_NOTE:'Not saved yet. Your answers are kept as a draft.'
const draftNote=(from,saved)=>'<p class="fx-note f10-wide f10-draft'+(held.week[from]?' fx-warn':'')+'" data-draft-note'+((saved?unsaved(from):hasText(draftOf(from)))?'':' hidden')+'><span>'+esc(draftLine(from))+'</span>'+(saved?' <button type="button" class="f10-link" data-act="week-discard" data-week="'+from+'">Discard draft</button>':'')+'</p>'
const lastWeek=()=>P.addDays(S.week().from,-7)
function reviewWeek(){
 if(state.week)return state.week
 const now=S.week().from,early=ui.daysTo(now)>=-1
 return early&&!weekRow(lastWeek())?.facts&&S.sessions.list({from:lastWeek(),to:P.addDays(now,-1)}).length?lastWeek():now
}
function reviewPanel(){
 const from=reviewWeek(),now=S.week().from,row=weekRow(from),saved=!!row?.facts
 const weeks=[{id:now,label:'This week'},{id:lastWeek(),label:'Last week'}]
 if(!weeks.some(w=>w.id===from))weeks.push({id:from,label:ui.date(from,{day:'numeric',month:'short'})})
 const f=saved?savedFacts(row):facts(from)
 let html=kit.seg('week',weeks,from,'Week to review')+'<p class="fx-note">'+esc(weekName(from))+(saved?' · saved'+(row.savedAt?' '+esc(ui.date(dayKey(row.savedAt))):''):'')+'</p>'+factsHtml(f)+(saved?sinceLine(row)+lackLine(row):'')+
  '<p class="f10-more-links">'+(from===now?'<button type="button" class="f10-link" data-act="analytics">Charts in Analytics</button>':'')+(S.commands.get('f09-report')&&from>=P.addDays(now,-56)?'<button type="button" class="f10-link" data-act="report" data-week="'+from+'">Weekly report</button>':'')+'</p>'+proposals(from)
 if(S.backup?.due())html+='<p class="fx-note fx-warn">No recent backup. <button type="button" class="f10-link" data-open="feature:settings">Open settings</button></p>'
 html+='<form class="f10-form" data-form="week" data-week="'+from+'">'+answerFields(from,draftOf(from))+draftNote(from,saved)+'<div class="f10-wide fx-actions"><button type="submit" class="fx-btn primary" data-save="week">'+(saved?'Save changes':'Save review')+'</button>'+
  (saved&&S.replaced.has('F02')?kit.button('Plan next week',{attrs:{'data-act':'plan','data-week':P.addDays(from,7)}}):'')+kit.button('Clear answers',{kind:'quiet',attrs:{'data-act':'week-clear','data-week':from,hidden:!hasText(draftOf(from))}})+'</div></form>'
 return kit.panel(html,{title:'Weekly review',cls:'f10-review',attrs:{'data-review':from}})
}
// What was typed on screen, on top of the draft, which can hold answers from another tab.
const answersIn=(form,from)=>({...draftOf(from),...Object.fromEntries(ASK.map(([k])=>form.elements[k]).filter(el=>el.value!==el.defaultValue).map(el=>[el.name,el.value]))})
// The older weekly review field stays written for the current week.
function mirror(from,answers){
 if(from!==S.week().from)return
 weeklyReview={workedWell:answers.workedWell||'',improve:answers.improve||'',focus:answers.focus||''}
 saveAnalyticsState()
}
const putWeek=row=>S.write(WEEKS,[...list(WEEKS).filter(r=>r.id!==row.id),row].sort((a,b)=>a.id<b.id?-1:1))
let savedJust=0
function saveWeek(from=reviewWeek(),answers=draftOf(from)){
 const row=weekRow(from),at=Date.now()
 answers=Object.fromEntries(ASK.map(([k])=>[k,String(answers[k]||'').trim()]))
 if(row?.facts&&!differs(answers,row.answers,ASK)){dropDraft('week',from);return showToast('No answer has changed','info')}
 const done=S.undo.run(!hasText(answers)&&hasText(row?.answers)?'Answers cleared for '+weekName(from):'Weekly review for '+weekName(from)+' saved',()=>{
  putWeek({id:from,from,to:P.addDays(from,6),facts:row?.facts?savedFacts(row):facts(from),answers,savedAt:row?.facts&&row.savedAt||at,versions:[...(row?.versions||[]),{at,answers}]})
  mirror(from,answers)
  // Undo gives the text back as a draft, unless a newer one is there.
 },{also:()=>{if(hasText(answers)&&!draftFor('week',from))putDraft('week',from,answers);fillWeek(from)}})
 if(refused(done)){putDraft('week',from,answers);keepDraft();return draw()}
 dropDraft('week',from);savedJust=Date.now()
 state.week=from;state.editWeek=null
 draw()
}
// Earlier versions of a saved review keep their text.
function clearWeek(from){
 // Clear answers stands where Save review was, so the second click of a double click must not reach it.
 if(Date.now()-savedJust<800)return
 const row=weekRow(from),was={...draftOf(from)},typed=!!draftFor('week',from),label='Answers cleared for '+weekName(from),at=Date.now()
 // Answers typed since then stay beside the ones that come back.
 const back=()=>{
  const now=draftFor('week',from)
  if(typed||now)putDraft('week',from,Object.fromEntries(ASK.map(([k])=>[k,now?.[k]?.trim()?now[k]:was[k]||''])))
  fillWeek(from)
 }
 clearTimeout(draftTimer)
 const done=S.undo.run(label,()=>{
  if(row?.facts){if(hasText(row.answers))putWeek({...row,answers:{...NONE},versions:[...(row.versions||[]),{at,answers:{...NONE}}]})}
  else if(row)S.write(WEEKS,list(WEEKS).filter(r=>r.id!==from))
  if(row)mirror(from,NONE)
 },{also:back})
 if(refused(done)){keepDraft();return}
 dropDraft('week',from);draw()
 if(!done.ok)showToast(label,'success',{label:'Undo',fn:()=>{back();draw()}})
 host.querySelector('[data-review] textarea')?.focus({preventScroll:true})
}
function discardWeek(from){
 const was=draftFor('week',from),changed=unsaved(from)
 dropDraft('week',from);draw()
 if(changed)showToast('Changes to the review for '+weekName(from)+' discarded','info',{label:'Undo',fn:()=>{putDraft('week',from,was);fillWeek(from);draw()}})
}
// Typing is kept as a draft row for its week until Save stores the facts.
let draftTimer
function keepDraft(){
 clearTimeout(draftTimer)
 draftTimer=setTimeout(()=>{
  try{
   for(const from of draftKeys('week')){
    const row=weekRow(from),answers=draftOf(from)
    if(row?.facts||!row&&!hasText(answers))continue
    putWeek({id:from,from,to:P.addDays(from,6),facts:null,answers:{...answers},savedAt:0,versions:row?.versions||[]})
    mirror(from,answers)
   }
  }catch{}
  storeDrafts()
 },800)
}
function showReview(from){
 state.week=from||null
 if(document.body.dataset.activeSub!=='logs')S.open({feature:'logs'})
 draw()
 const panel=host.querySelector('[data-review]')
 panel?.scrollIntoView({block:'start',behavior:studyReduced()?'auto':'smooth'})
 panel?.querySelector('textarea')?.focus({preventScroll:true})
}
// Analytics owns the report. It opens on the current week, so the week under review is picked there.
function openReport(from){
 S.commands.get('f09-report').run('')
 const pick=/** @type {HTMLSelectElement|null} */(document.querySelector('dialog[open] .f09-report select'))
 if(!pick||pick.value===from||![...pick.options].some(o=>o.value===from))return
 pick.value=from;pick.dispatchEvent(new Event('change'))
}
function pastPanel(){
 const rows=weekRows().filter(r=>r.facts||r.id<S.week().from&&hasText(r.answers)).sort((a,b)=>a.id<b.id?1:-1)
 const saved=list(DAILY),waiting=draftKeys('daily').filter(date=>!saved.some(r=>r.date===date))
 const days=[...saved,...waiting.map(date=>({date,...draftFor('daily',date)}))].sort((a,b)=>String(b.date).localeCompare(String(a.date)))
 if(!rows.length&&!days.length)return''
 const answer=(label,text)=>text?'<dt>'+esc(label)+'</dt><dd>'+esc(text)+'</dd>':''
 const weeks=rows.map(r=>{
  const editing=state.editWeek===r.id,earlier=(Array.isArray(r.versions)?r.versions:[]).slice(0,-1).reverse(),f=r.facts&&savedFacts(r)
  return'<details class="f10-past" data-key="w-'+r.id+'"'+(editing?' open':'')+'><summary><span>'+esc(weekName(r.id))+'</span><small class="fx-num">'+esc(f?exact(f.totalSec):'no saved totals')+'</small></summary>'+
   (f?factsHtml(f)+sinceLine(r)+lackLine(r):'')+
   (editing?'<form class="f10-form" data-form="week" data-week="'+r.id+'">'+answerFields(r.id,draftOf(r.id))+draftNote(r.id,true)+'<div class="f10-wide fx-actions"><button type="submit" class="fx-btn primary" data-save="past">Save changes</button>'+kit.button('Cancel',{kind:'quiet',attrs:{'data-act':'week-cancel','data-week':r.id}})+'</div></form>'
    :'<dl>'+(ASK.map(([k,label])=>answer(label,r.answers?.[k])).join('')||'<dt>No answers written</dt>')+'</dl>'+(unsaved(r.id)?'<p class="fx-note">Unsaved changes are kept as a draft.</p>':'')+kit.button('Edit answers',{small:true,attrs:{'data-act':'week-edit','data-week':r.id,'aria-label':'Edit answers for '+weekName(r.id)}}))+
   (earlier.length?'<details data-key="v-'+r.id+'"><summary>'+esc(ui.plural(earlier.length,'earlier version'))+'</summary>'+earlier.map(v=>'<dl><dt class="fx-num">'+esc(ui.date(dayKey(v.at))+' at '+time(v.at))+'</dt></dl><dl>'+ASK.map(([k,label])=>answer(label,v.answers?.[k])).join('')+'</dl>').join('')+'</details>':'')+'</details>'
 }).join('')
 const dailies=days.map(r=>'<li class="fx-row"><button type="button" class="f10-option" data-act="daily" data-date="'+esc(r.date)+'"><small>'+esc(ui.date(r.date)+(draftFor('daily',r.date)?' · draft, not saved':''))+'</small><span>'+esc([r.wentWell,r.toImprove].filter(Boolean).join(' · ')||'No answers written')+'</span></button></li>').join('')
 return kit.panel(weeks+(days.length?'<details class="f10-past" data-key="dailies"><summary><span>Daily reviews</span><small class="fx-num">'+days.length+'</small></summary><ul class="fx-list">'+dailies+'</ul></details>':''),{title:'Past reviews'})
}

// ---------- Distractions ----------

const distLog=()=>S.read(DIST,{}).log||[]
const patchDistraction=(id,fn,label)=>{
 S.quietly(S.giveIds)
 S.undo.run(label,()=>{
  const v=S.read(DIST,{}),today_=today()
  const log=fn(v.log||[])
  distractions={...v,date:today_,log,count:log.filter(d=>localDate(new Date(d.time))===today_).length}
  S.write(DIST,distractions)
 })
}
if(!S.session?.undistract)S.ui.editable('distraction',{reason:{label:'Reason',maxlength:120,get:id=>distLog().find(d=>d.id===id)?.reason||'',set:(id,v)=>patchDistraction(id,log=>log.map(d=>d.id===id?{...d,reason:v||undefined}:d),'Reason changed')}})
function addDistraction(){
 if(typeof window.logDistraction!=='function')return
 S.quietly(S.giveIds)
 S.undo.run('Distraction logged',()=>{
  window.logDistraction()
  const v=S.read(DIST,{}),last=v.log?.at(-1)
  if(last&&!last.id){last.id=S.uid('ds-');S.write(DIST,v)}
  distractions=v
 })
 draw()
}
function hourView(rows){
 if(!rows.length)return''
 const counts={};for(const d of rows){const h=new Date(d.time).getHours();counts[h]=(counts[h]||0)+1}
 const hours=Object.keys(counts).map(Number),lo=Math.min(...hours),hi=Math.max(...hours),max=Math.max(...Object.values(counts)),peak=hours.find(h=>counts[h]===max)
 const label=h=>String(h).padStart(2,'0')+':00'
 return'<figure class="f10-hours"><figcaption>Most distractions start around '+esc(label(peak))+', '+esc(String(max))+' of '+rows.length+'.</figcaption><div role="list">'+
  Array.from({length:hi-lo+1},(_,i)=>lo+i).map(h=>'<span role="listitem" aria-label="'+esc(label(h)+', '+ui.plural(counts[h]||0,'distraction'))+'"><b style="height:'+Math.round((counts[h]||0)/max*56)+'px"></b><small>'+esc(label(h))+'</small></span>').join('')+'</div></figure>'
}

// ---------- Timeline ----------

// Singular, plural and tab name of each kind.
const KINDS={all:['record','records','All'],sessions:['session','sessions','Sessions'],notes:['note','notes','Notes'],reviews:['review','reviews','Reviews'],distractions:['distraction','distractions','Distractions']}
// One entry per day that holds anything, newest first.
function buildDays(){
 const q=state.query.trim(),days={},want=kind=>state.kind==='all'||state.kind===kind
 const add=(key,item)=>{if(state.date&&key!==state.date)return;(days[key]??={key,items:[],sec:0}).items.push(item)}
 const match=text=>!q||finds(text,q)
 const code=state.subject
 if(want('sessions'))for(const s of S.sessions.list()){
  if(code&&s.subject!==code||q&&!match([s.subject,taskOf(s),examText(s),s.note,source(s),s.subjectText].join(' ')))continue
  add(S.sessions.day(s),{type:'session',at:s.start,s})
 }
 if(state.kind!=='notes'&&want('sessions')&&!q)for(const s of S.sessions.list({removed:true}))if(s.removed&&(!code||s.subject===code))add(S.sessions.day(s),{type:'removed',at:0,s})
 if(want('notes'))for(const n of quickNotes){
  if(n.pinned||code&&n.subject!==code||!match(n.text+' '+n.subject))continue
  add(localDate(new Date(n.createdAt)),{type:'note',at:new Date(n.createdAt).getTime(),n})
 }
 if(want('reviews')&&!code)for(const r of list(DAILY)){
  if(match('daily review '+r.wentWell+' '+r.toImprove))add(r.date,{type:'daily',at:new Date(r.timestamp||r.date).getTime(),r})
 }
 if(state.kind==='reviews'&&!code)for(const r of weekRows())if(hasText(r.answers)&&match('weekly review '+ASK.map(([k])=>r.answers[k]).join(' '))){const to=P.addDays(r.id,6);add(to,{type:'weekly',at:S.parseDay(to).getTime()+86e6,r})}
 if(want('distractions')&&!code)for(const d of distLog())if(match('distraction '+(d.reason||'')))add(localDate(new Date(d.time)),{type:'distraction',at:new Date(d.time).getTime(),d})
 if(want('sessions')){
  for(const day of Object.values(days))day.sec=day.items.reduce((n,x)=>n+(x.type==='session'?x.s.durationSec:0),0)
  const known=new Set(S.sessions.list({removed:true}).map(S.sessions.day))
  // Older days hold a total without sessions.
  if(!q&&!code)for(const d of dailyHistory)if(+d.hours>0&&!known.has(d.date)&&(!state.date||d.date===state.date)){
   const day=days[d.date]??={key:d.date,items:[],sec:0}
   day.sec=d.hours*3600;day.totalOnly=true
  }
 }
 return Object.values(days).sort((a,b)=>a.key<b.key?1:-1).map(day=>{day.items.sort((a,b)=>b.at-a.at);return day})
}
const rating=n=>n?'Rated '+n+' of 5':''
function history(s){
 if(!s.corrections?.length)return''
 const first={};for(const c of s.corrections)for(const[k,v]of Object.entries(c.was))if(!(k in first))first[k]=v
 const names={subject:['Subject',v=>v],start:['Start',v=>ui.date(dayKey(v))+' at '+time(v)],durationSec:['Length',v=>dur(v)],taskId:['Task',v=>todos.find(t=>t.id===v)?.task||(v==null?'None':'Removed task')],
  examId:['Exam',v=>{const x=exams.find(e=>e.id===v);return x?examName(x):v==null?'None':'Removed exam'}]}
 return'<div class="f10-history"><h5>First recorded</h5><dl>'+Object.entries(first).filter(([k])=>names[k]).map(([k,v])=>'<dt>'+names[k][0]+'</dt><dd>'+esc(names[k][1](v))+'</dd>').join('')+'</dl>'+
  '<p class="fx-note">Corrected '+esc(s.corrections.map(c=>ui.date(dayKey(c.at))+' at '+time(c.at)).join(', '))+'.</p></div>'
}
// The rows of one session, after a change of subject or across midnight, say which part they are.
let parts=new Map()
function readParts(){
 parts=new Map()
 for(const run of ledger.runs())if(run.rows.length>1)run.rows.slice().sort((a,b)=>a.start-b.start).forEach((s,i)=>parts.set(s.id,'Part '+(i+1)+' of '+run.rows.length+' of one session'))
}
function sessionItem(s){
 const open=state.open===s.id,editing=state.edit?.id===s.id,task=taskOf(s),exam=examText(s),dist=s.distractions?.length||0
 const range=rangeOf(s),part=parts.get(s.id)
 const chips=S.links.chips('session',s.id)
 return'<li class="f10-item f10-session'+(open?' open':'')+'" data-ref="session:'+esc(s.id)+'" data-session="'+esc(s.id)+'" tabindex="0" aria-label="'+esc(s.subject+', '+dur(s.durationSec)+', '+range+'. Enter opens, C corrects, Delete removes')+'">'+
  '<div class="f10-line">'+dot(s.subject)+'<div class="grow"><div class="f10-title"><strong>'+esc(s.subject)+'</strong><span class="fx-num">'+esc(dur(s.durationSec))+'</span>'+(s.corrections?.length?kit.badge('Corrected'):'')+'</div>'+
  '<div class="fx-meta"><span class="f10-range">'+esc(range)+'</span><span>'+esc(source(s))+'</span>'+[part,task,exam,rating(s.rating),dist&&ui.plural(dist,'distraction')].filter(Boolean).map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>'+
  (s.note?'<p class="f10-text">'+esc(s.note)+'</p>':'')+(chips?'<div class="f10-chips">'+chips+'</div>':'')+'</div>'+
  '<div class="f10-acts">'+kit.button('Correct',{kind:'quiet',small:true,attrs:{'data-act':'correct','data-sid':s.id,'aria-label':'Correct '+s.subject+' session'}})+kit.button('Remove',{kind:'quiet danger',small:true,attrs:{'data-act':'remove','data-sid':s.id,'aria-label':'Remove '+s.subject+' session'}})+'</div></div>'+
  (editing?correctForm(s,state.edit.values):open?'<div class="f10-more">'+history(s)+(s.segments?.length?'<p class="fx-note">'+esc(s.segments.map(g=>g.step+' '+dur(((typeof g.end==='number'?g.end:new Date(g.end).getTime())-new Date(g.start).getTime())/1000)).join(', '))+'</p>':'')+
   (s.markers?.length?'<p class="fx-note">'+esc(s.markers.map(m=>time(m.at)+' '+(m.label||'mark')).join(', '))+'</p>':'')+kit.button('Add note',{small:true,attrs:{'data-act':'note-for','data-sid':s.id}})+'</div>':'')+'</li>'
}
function noteItem(n,sessions){
 const hit=offer(n,sessions),key=esc('note:'+n.id)
 return'<li class="f10-item f10-note" data-ref="'+key+'" tabindex="-1"><div class="f10-line"><i class="f10-mark note" aria-hidden="true"></i><div class="grow"><button type="button" class="f10-body" data-edit="'+key+':text" aria-label="'+esc('Edit note: '+n.text)+'">'+esc(n.text)+'<span class="f10-pen" aria-hidden="true">'+kit.icon('pencil-line')+'</span></button>'+
  '<div class="fx-meta"><button type="button" class="f10-link" data-edit="'+key+':subject" aria-label="'+esc('Change note subject, now '+n.subject)+'">'+esc(n.subject)+'</button><span>Note, '+esc(n.pinned?ui.date(localDate(new Date(n.createdAt))):time(new Date(n.createdAt).getTime()))+'</span>'+(n.editedAt?'<span>Edited</span>':'')+'</div>'+
  '<div class="f10-chips">'+S.links.chips('note',n.id)+'</div>'+
  (hit?'<div class="f10-offer fx-proposed"><span>Written during or just after '+esc(short(hit))+'</span>'+kit.button('Link',{small:true,attrs:{'data-act':'offer','data-note':n.id,'data-sid':hit.id}})+kit.button('No',{kind:'quiet',small:true,attrs:{'data-act':'offer-no','data-note':n.id,'data-sid':hit.id,'aria-label':'Do not link'}})+'</div>':'')+'</div>'+
  // Phones put Remove and the ⋯ menu on the meta line, so a note gains no row.
  '<div class="f10-acts">'+kit.button(n.pinned?'Unpin':'Pin',{kind:'quiet',small:true,attrs:{'data-act':'pin','data-note':n.id}})+kit.button('Link',{kind:'quiet',small:true,attrs:{'data-act':'link','data-note':n.id,'aria-label':'Link note'}})+
  kit.button('Remove',{kind:'quiet danger',small:true,attrs:{'data-act':'delete-note','data-note':n.id,'aria-label':'Remove note'}})+
  kit.button('',{kind:'quiet',small:true,iconName:'ellipsis',attrs:{'data-act':'note-menu','data-note':n.id,'aria-label':'More note actions','aria-haspopup':'menu'}})+'</div></div></li>'
}
function item(x,sessions){
 if(x.type==='session')return sessionItem(x.s)
 if(x.type==='note')return noteItem(x.n,sessions)
 if(x.type==='daily')return'<li class="f10-item" data-ref="daily:'+esc(x.r.id)+'" tabindex="-1"><div class="f10-line"><i class="f10-mark review" aria-hidden="true"></i><div class="grow"><strong class="f10-title">Daily review'+(draftFor('daily',x.r.date)?kit.badge('Unsaved draft'):'')+'</strong><p class="f10-text">'+esc([x.r.wentWell,x.r.toImprove].filter(Boolean).join('\n')||'No answers written')+'</p></div><div class="f10-acts">'+kit.button('Edit',{kind:'quiet',small:true,attrs:{'data-act':'daily','data-date':x.r.date,'aria-label':'Edit daily review'}})+'</div></div></li>'
 if(x.type==='weekly')return'<li class="f10-item"><div class="f10-line"><i class="f10-mark review" aria-hidden="true"></i><div class="grow"><strong class="f10-title">Weekly review, '+esc(weekName(x.r.id))+(x.r.facts?'':kit.badge('Draft'))+'</strong><p class="f10-text">'+esc(ASK.map(([k])=>x.r.answers[k]).filter(Boolean).join('\n'))+'</p></div><div class="f10-acts">'+kit.button('Open',{kind:'quiet',small:true,attrs:{'data-act':'week-open','data-week':x.r.id}})+'</div></div></li>'
 const d=x.d
 return'<li class="f10-item" data-ref="distraction:'+esc(d.id||d.time)+'" tabindex="-1"><div class="f10-line"><i class="f10-mark distraction" aria-hidden="true"></i><div class="grow"><strong class="f10-title">Distraction at '+esc(time(new Date(d.time).getTime()))+'</strong>'+
  (d.id?'<div class="fx-meta"><button type="button" class="f10-link" data-edit="distraction:'+esc(d.id)+':reason" aria-label="'+(d.reason?esc('Change reason, now '+d.reason):'Add a reason')+'">'+esc(d.reason||'Add a reason')+'</button></div>':'')+'</div><div class="f10-acts">'+kit.button('Remove',{kind:'quiet danger',small:true,attrs:{'data-act':'dist-remove','data-id':d.id||'','data-time':d.time,'aria-label':'Remove distraction'}})+'</div></div></li>'
}
function dayBlock(day,sessions){
 let items=day.items
 const removed=items.filter(x=>x.type==='removed'),dist=items.filter(x=>x.type==='distraction')
 items=items.filter(x=>x.type!=='removed'&&(state.kind!=='all'||x.type!=='distraction'))
 const runs=new Set(items.filter(x=>x.type==='session').map(x=>x.s.groupId||x.s.id)).size
 const total=day.sec?exact(day.sec)+(day.totalOnly?' · day total only':runs?' in '+ui.plural(runs,'session'):''):''
 return'<section class="f10-day"><header><h4>'+esc(dayLabel(day.key))+'</h4><span class="fx-num">'+esc(total)+'</span></header><ul>'+items.map(x=>item(x,sessions)).join('')+'</ul>'+
  (state.kind==='all'&&dist.length?'<button type="button" class="f10-link f10-quiet" data-act="dist-day" data-date="'+day.key+'">'+esc(ui.plural(dist.length,'distraction'))+'</button>':'')+
  (removed.length?'<details data-key="r-'+day.key+'" class="f10-removed"><summary>'+esc(ui.plural(removed.length,'removed session'))+'</summary><ul>'+removed.map(x=>'<li class="fx-row" data-ref="removed:'+esc(x.s.id)+'" tabindex="-1"><div class="grow"><s>'+esc(x.s.subject+', '+dur(x.s.durationSec))+'</s><span class="fx-meta"><span>'+esc(rangeOf(x.s))+'</span>'+(taskOf(x.s)?'<span>'+esc(taskOf(x.s))+'</span>':'')+'<span>Not in your totals</span></span></div>'+kit.button('Restore',{small:true,attrs:{'data-act':'restore','data-sid':x.s.id,'aria-label':'Restore '+ledger.name(x.s)}})+'</li>').join('')+'</ul></details>':'')+'</section>'
}
const pinnedNotes=()=>state.kind==='all'||state.kind==='notes'?quickNotes.filter(n=>n.pinned&&!hiding(n).length):[]
// How many records show once these filters change.
function countWith(change){
 const was={};for(const k in change){was[k]=state[k];state[k]=change[k]}
 try{return pinnedNotes().length+buildDays().reduce((n,d)=>n+d.items.filter(x=>x.type!=='removed').length+(d.totalOnly?1:0),0)}finally{Object.assign(state,was)}
}
// Names every filter in use, and clears each one alone.
function noMatch(){
 const q=state.query.trim(),{subject,date,kind}=state,[one,many,tab]=KINDS[kind]
 const where=date?' on '+ui.date(date):''
 const text=subject&&(kind==='reviews'||kind==='distractions')?tab+' have no subject, so the '+subject+' filter hides them':
  q?'No '+(subject?subject+' ':'')+one+' matches "'+clip(q,60)+'"'+where:'No '+(subject?subject+' ':'')+many+where
 const count=label=>n=>label+(n?' ('+n+')':'')
 const only=(key,label,to='')=>({key,n:countWith({[key]:to}),label:count(label)})
 const ways=[q&&only('query','Clear search'),subject&&only('subject','Search all subjects'),date&&only('date','Any date')].filter(Boolean)
 const wider=kind!=='all'&&only('kind','Search all records','all')
 return kit.empty(text,[...ways,...(wider&&wider.n?[wider]:[])].sort((a,b)=>+!!b.n-+!!a.n).map(w=>kit.button(w.label(w.n),{attrs:{'data-act':'clear-one','data-filter':w.key}})).join('')+(ways.length>1?kit.button('Clear all',{kind:'quiet',attrs:{'data-act':'clear'}}):''))
}
function timelineBody(){
 readParts()
 const days=buildDays(),sessions=S.sessions.list(),filtered=state.query.trim()||state.subject||state.date,pinned=pinnedNotes()
 let out=pinned.length?'<section class="f10-day f10-pinned"><header><h4>Pinned notes</h4></header><ul>'+pinned.map(n=>noteItem(n,sessions)).join('')+'</ul></section>':''
 if(state.kind==='distractions')out+='<div class="f10-distBar">'+kit.button('Log distraction',{small:true,attrs:{'data-act':'dist-add'}})+'</div>'+hourView(distLog())
 out+=days.slice(0,state.days).map(d=>dayBlock(d,sessions)).join('')
 if(days.length>state.days)out+=kit.button('Show earlier days',{attrs:{'data-act':'more'}})
 if(!days.length&&!pinned.length){
  if(filtered)out+=noMatch()
  else if(state.kind==='all'||state.kind==='sessions')out+=kit.empty('Finished sessions appear here',kit.button('Start a session',{attrs:{'data-act':'start'}}),'clock-3')
  else out+=kit.empty({notes:'Notes you write appear here',reviews:'Saved reviews appear here',distractions:'Distractions you log appear here'}[state.kind])
 }
 else if(!sessions.length&&!filtered&&state.kind==='all')out=kit.empty('Finished sessions appear here',kit.button('Start a session',{attrs:{'data-act':'start'}}))+out
 return out
}
// The filters show once there is something to filter, or while one is set.
const hasRecords=()=>S.sessions.list({removed:true}).length||quickNotes.length||list(DAILY).length||weekRows().some(r=>hasText(r.answers))||distLog().length||dailyHistory.some(d=>+d.hours>0)
function timeline(){
 const bar=hasRecords()||state.query||state.subject||state.date||state.kind!=='all'
 const codes=[...new Set([...S.subjects.list().map(x=>x.code),...S.sessions.list().map(s=>s.subject),...quickNotes.map(n=>n.subject)])]
 return kit.panel((bar?'<div class="f10-filters"><input class="fx-input f10-search" type="search" name="query" value="'+esc(state.query)+'" aria-label="Search sessions, notes and reviews" placeholder="Search sessions, notes and reviews">'+
  select('fsubject',options([['','All subjects'],...codes.map(c=>[c,c])],state.subject),'aria-label="Subject"')+input('fdate','date',state.date,'aria-label="Show one date"')+'</div>'+
  kit.seg('kind',Object.entries(KINDS).map(([id,x])=>({id,label:x[2]})),state.kind,'Show')+
  (state.date||state.subject?kit.button('Clear filters',{kind:'quiet',small:true,attrs:{'data-act':'clear'}}):''):'')+
  '<div class="f10-days'+(bar?'':' bare')+'">'+timelineBody()+'</div>',{cls:'f10-timeline',attrs:{'aria-label':'Timeline'}})
}

// ---------- Records ----------

const MILESTONES=[...[1,5,10,25,50,100,200,300,500,1000,1500,2000].map((n,i)=>['hours',n,['First Hour','Dedicated Learner','Knowledge Seeker','Committed Scholar','Study Master','Expert Level','Academic Warrior','Knowledge Master','Study Legend','1000 Hour Club','Elite Scholar','Mastery Achieved'][i]]),
 ['streak',7,'7-Day Streak'],['streak',14,'14-Day Streak'],['streak',30,'30-Day Streak'],['tasks',10,'Task Champion'],['tasks',50,'Task Master'],['tasks',100,'Task Legend']]
// The history can hold a thousand rows that never change, so each one is written once.
const timerItems=new WeakMap()
function timerItem(h){
 if(!timerItems.has(h))timerItems.set(h,'<li class="fx-row"><div class="grow"><span class="title">'+esc(h.subject)+'</span><span class="fx-meta">'+esc([h.task,ui.date(String(h.timestamp).slice(0,10))+' at '+time(new Date(h.timestamp).getTime())].filter(Boolean).join(' · '))+'</span></div><span class="fx-num">'+esc(exact(h.duration))+'</span></li>')
 return timerItems.get(h)
}
// A cycle counts while its session does.
const cycleRows=(/** @type {any} */filter={})=>S.session?.cycles?.(filter)??list('lobdellSessions_v1').filter(c=>(!filter.from||c.date>=filter.from)&&(!filter.to||c.date<=filter.to))
function recordsPanel(){
 const rows=S.sessions.list(),byDay={}
 for(const s of rows)byDay[S.sessions.day(s)]=(byDay[S.sessions.day(s)]||0)+s.durationSec/3600
 for(const d of dailyHistory)byDay[d.date]=Math.max(byDay[d.date]||0,+d.hours||0)
 const hours=Object.values(byDay).reduce((a,b)=>a+b,0),streak=S.streak(),done=todos.filter(t=>t.completed).length,rule=settings.streakMinMinutes>0?streak.rule+',':'Daily goal met'
 const marks=MILESTONES.map(([type,target,name])=>{
  const current=type==='hours'?hours:type==='tasks'?done:streak.current,best=type==='streak'?streak.longest:current,met=best>=target
  const what=type==='hours'?target+(target===1?' hour':' hours')+' studied':type==='tasks'?target+' tasks done':rule+' '+target+' days in a row'
  const at=type==='hours'?Math.floor(current*10)/10:current
  return{met,type,target,share:current/+target,line:name+', '+at+' of '+target+(type==='hours'?' h':type==='tasks'?' tasks':' days'),html:'<li class="f10-milestone'+(met?' met':'')+'"><div><strong>'+esc(name)+'</strong><small>'+esc(what)+'</small></div><span class="fx-num">'+(met?'Reached':esc(at+' / '+target))+'</span>'+kit.meter({value:met?target:current,max:target,label:name+', '+(met?'reached':'not reached')})+'</li>'}
 })
 const next=['hours','streak','tasks'].map(t=>marks.find(m=>m.type===t&&!m.met)).filter(Boolean),reached=marks.filter(m=>m.met),nearest=next.slice().sort((a,b)=>b.share-a.share)[0]
 const since=P.addDays(today(),-6),runs=ledger.runs(),rated=runs.map(r=>({rating:r.rows.find(s=>s.rating)?.rating})).filter(r=>r.rating),cycles=cycleRows(),cr=cycles.filter(c=>c.rating),full=filter=>cycleRows(filter).filter(c=>c.completed!==false).length
 const average=a=>a.length?(a.reduce((n,x)=>n+ +x.rating,0)/a.length).toFixed(1):'none'
 // The older history keeps a copy of each timed row. Copies of removed sessions are left out.
 const all=timerHistoryIndex().all,gone=new Set(),ends=new Map()
 if(all.length){
  for(const x of rows){const key=lengthKey(x.subject,x.durationSec);if(!ends.has(key))ends.set(key,[]);ends.get(key).push(S.sessions.end(x))}
  const free=({h,at})=>!gone.has(h)&&!(ends.get(lengthKey(h.subject,h.duration))||[]).some(end=>Math.abs(end-at)<5000)
  for(const s of S.sessions.list({removed:true}))if(s.removed){
   const copy=timerRow(Object.assign({...s},...(s.corrections||[]).map(c=>c.was).reverse()),free)
   if(copy)gone.add(copy)
  }
 }
 const timers=all.filter(h=>!gone.has(h)).reverse()
 return kit.panel('<details data-key="milestones"><summary><span><span>Milestones</span><small class="f10-next">'+esc(nearest?'Next: '+nearest.line:'All reached')+'</small></span><small class="fx-num">'+reached.length+' of '+marks.length+'</small></summary><ul class="f10-milestones">'+next.map(m=>m.html).join('')+'</ul>'+
   '<details data-key="all-milestones"><summary>All milestones</summary><ul class="f10-milestones">'+marks.map(m=>m.html).join('')+'</ul></details></details>'+
  '<details data-key="stats"><summary>Timer stats</summary><div class="f10-stats">'+kit.stat('Sessions, all time',String(runs.length))+kit.stat('Sessions today',String(ledger.count({from:today(),to:today()})))+kit.stat('Sessions, last 7 days',String(ledger.count({from:since,to:today()})))+kit.stat('Average rating, all time',rated.length?average(rated):'Not rated',rated.length?'from '+ui.plural(rated.length,'rated session'):'')+'</div>'+
   '<p class="fx-note">One session runs from start to finish, also when the subject changes or midnight passes. Logged time and card reviews count. Days follow the clock of this device.</p>'+
   (cycles.length?'<p class="fx-note">30/12/5 cycles completed: '+full()+' in all, '+full({from:today(),to:today()})+' today, '+full({from:since,to:today()})+' in the last 7 days, average rating '+average(cr)+'.</p>':'')+'</details>'+
  (timers.length?'<details data-key="timers"><summary><span>Older timer history</span><small class="fx-num">'+timers.length+'</small></summary><p class="fx-note">A copy of each timed row as it was first recorded. It does not count toward your totals, and removed sessions are left out.</p><ul class="fx-list" data-scroll="timers">'+timers.map(timerItem).join('')+'</ul></details>':'')+
  '<details data-key="switches"><summary>Record checks</summary>'+switchList()+'</details>',{title:'Records'})
}

// ---------- Page ----------

let queued=false,stale=true
const visible=()=>!!host.closest('.v8-show')
function schedule(){
 stale=true
 if(queued||!visible())return
 queued=true
 queueMicrotask(()=>{queued=false;if(stale)draw()})
}
let drawn=''
/** @param {boolean} [arriving] */
function draw(arriving){
 stale=false
 const week=S.week(),sec=S.sessions.total({from:week.from,to:week.to}),count=ledger.count({from:week.from,to:week.to})
 const top=ui.daysTo(week.to)<=1,review=reviewPanel()
 const html=kit.head('Logs',{sub:count?'This week: '+exact(sec)+' in '+ui.plural(count,'session'):'Nothing recorded this week yet',
   actionsHtml:kit.button('Weekly review',{kind:'quiet',attrs:{'data-act':'review'}})+kit.button('Daily review',{kind:'quiet',attrs:{'data-act':'daily'}})+kit.button('Log time',{kind:'primary',attrs:{'data-act':'log'}})})+
  '<div class="f10-cols"><div class="f10-main">'+checkPanel()+(top?review:'')+composer()+timeline()+'</div><div class="f10-side">'+(top?'':review)+pastPanel()+recordsPanel()+'</div></div>'
 // Opening the section again keeps the page when nothing has changed.
 if(arriving&&html===drawn&&!host.dataset.stale&&!state.flash)return
 if(kit.draw(host,html))drawn=html
 if(chooser&&!chooser.isConnected)host.querySelector('[data-act=choose-checks]')?.replaceWith(chooser)
 if(state.flash){
  const el=host.querySelector('[data-ref="'+CSS.escape(state.flash)+'"]')
  if(el){
   el.classList.add('f10-new')
   if(!state.flashing){state.flashing=setTimeout(()=>{state.flash=null;state.flashing=0;host.querySelector('.f10-new')?.classList.remove('f10-new')},2000);window.studyPulse?.(el,3,260)}
  }
 }
}
function redrawTimeline(){const box=host.querySelector('.f10-days');if(box)box.innerHTML=timelineBody()}
// Says how many records the search left, once typing rests.
let sayTimer
function sayFound(){
 clearTimeout(sayTimer)
 sayTimer=setTimeout(()=>{if(state.query.trim()&&visible())ui.say(host.querySelector('.f10-days .fx-empty p')?.textContent||ui.plural(countWith({}),'record')+' found')},700)
}
const toSearch=()=>host.querySelector('[name=query]')?.focus()

// ---------- Events ----------

// Focus goes to the next suggestion, else to the first answer below them.
const toProposals=()=>{const next=host.querySelector('.f10-proposal button')||host.querySelector('[data-review] textarea');if(next instanceof HTMLElement)next.focus({preventScroll:true})}
const noteId=el=>quickNotes.find(n=>String(n.id)===el.dataset.note)?.id
const acts={
 log:()=>openLog(),
 start:()=>window.v8StartNow(),
 daily:el=>openDaily(el.dataset.date),
 review:()=>showReview(state.week),
 'week-open':el=>showReview(el.dataset.week),
 'week-edit':el=>{state.editWeek=el.dataset.week;draw();host.querySelector('.f10-past textarea')?.focus()},
 'week-cancel':el=>{state.editWeek=null;discardWeek(el.dataset.week);host.querySelector('[data-act="week-edit"][data-week="'+el.dataset.week+'"]')?.focus()},
 'week-discard':el=>{discardWeek(el.dataset.week);const box=el.closest('.f10-past')?'.f10-past form':'[data-review]';host.querySelector(box+' textarea')?.focus({preventScroll:true})},
 'week-clear':el=>clearWeek(el.dataset.week),
 plan:el=>S.open({feature:'schedule',date:el.dataset.week,action:'plan'}),
 accept:el=>{
  const x=S.targets.suggest(el.dataset.week).find(s=>s.key===el.dataset.key);if(!x)return draw()
  S.undo.run(S.subjects.get(x.subjectId).code+' target accepted',()=>{S.targets.accept(x,el.dataset.week);S.links.dismiss(x.key)})
  draw();toProposals()
 },
 later:el=>{
  const{key,week}=el.dataset,x=S.targets.suggest(week).find(s=>s.key===key);if(!x)return draw()
  S.undo.run(S.subjects.get(x.subjectId).code+' target suggestion hidden for today',()=>S.links.dismiss(key,{until:today()}))
  draw();toProposals()
 },
 analytics:()=>S.open({feature:'analytics'}),
 report:el=>openReport(el.dataset.week),
 'all-checks':()=>{allChecks=true;draw()},
 'choose-checks':el=>{
  // A switch redraws the page, so the button that opened the list goes back in its place.
  chooser=el
  let byKey=false
  const keys=e=>{byKey=e.key==='Escape'}
  addEventListener('keydown',keys,true)
  const{el:box}=ui.popover(el,box=>{box.innerHTML=switchList();box.addEventListener('change',e=>flip(e.target))},{label:'Record checks'})
  const done=()=>{
   removeEventListener('keydown',keys,true)
   if(chooser===el)chooser=null
   // Without checks left the button is gone, and the same switches are under Records.
   if(byKey&&!el.isConnected)host.querySelector('details[data-key=switches]>summary')?.focus()
  }
  if(!box.isConnected)return done()
  new MutationObserver((_,watch)=>{if(!box.isConnected){watch.disconnect();done()}}).observe(box.parentNode,{childList:true})
 },
 logit:el=>{
  const c=checks().find(x=>x.key===el.dataset.key);if(!c)return draw()
  state.logIt={key:c.key,start:hm(c.from),minutes:String(Math.round((c.to-c.from)/6e4))}
  draw();host.querySelector('[data-form="logit"] [data-save]')?.focus()
 },
 'logit-cancel':()=>{state.logIt=null;draw()},
 missed:el=>{
  const c=checks().find(x=>x.key===el.dataset.key);if(!c)return draw()
  S.undo.run(nameOf(c.block)+' marked as missed',()=>{P.change(c.date,c.block.id,{outcome:false});mark(c.key,'missed')})
  draw()
 },
 ignore:el=>{const c=checks().find(x=>x.key===el.dataset.key);S.undo.run('Check ignored'+(c?': '+checkName(c):''),()=>mark(el.dataset.key,'ignored'));draw()},
 correct:el=>startCorrect(el.dataset.sid),
 'correct-cancel':()=>{const id=state.edit?.id;state.edit=null;draw();host.querySelector('[data-session="'+CSS.escape(id||'')+'"]')?.focus()},
 remove:el=>removeSession(el.dataset.sid),
 restore:el=>restoreSession(el.dataset.sid),
 'note-for':el=>{state.noteFor=el.dataset.sid;draw();const box=host.querySelector('[name="f10note"]');box.scrollIntoView({block:'center'});box.focus({preventScroll:true})},
 unfor:()=>{state.noteFor=null;draw()},
 pin:el=>{const n=quickNotes.find(x=>String(x.id)===el.dataset.note);patchNote(n.id,{pinned:!n.pinned},'Note '+quote(n.text)+(n.pinned?' unpinned':' pinned'))},
 link:el=>linkSheet(el.dataset.note),
 offer:el=>{S.links.add('note-link',{kind:'note',id:noteId(el)},{kind:'session',id:el.dataset.sid});draw()},
 'offer-no':el=>{S.undo.run('Suggestion hidden',()=>S.links.dismiss('note-link:'+el.dataset.note+':'+el.dataset.sid));draw()},
 'delete-note':el=>removeNote(el.dataset.note),
 'note-menu':el=>{
  const n=quickNotes.find(x=>String(x.id)===el.dataset.note);if(!n)return draw()
  ui.menu(el,[{label:'Edit',run:()=>startEdit(n.id,'text')},{label:'Change subject',detail:n.subject,run:()=>startEdit(n.id,'subject')},{label:n.pinned?'Unpin':'Pin',run:()=>acts.pin(el)},{label:'Link',run:()=>linkSheet(el.dataset.note)},{label:'Remove',danger:true,run:()=>removeNote(n.id)}],'Note actions')
 },
 'dist-add':()=>addDistraction(),
 'dist-day':el=>{state.kind='distractions';state.date=el.dataset.date;draw()},
 'dist-remove':el=>{
  const id=el.dataset.id,at=el.dataset.time,reason=distLog().find(d=>id?d.id===id:d.time===at)?.reason,near=nextTo('distraction:'+(id||at))
  const label='Distraction '+(reason?quote(reason)+' ':'')+'at '+time(new Date(at).getTime())+', '+ui.date(localDate(new Date(at)))+' removed'
  if(id&&S.session?.undistract)S.undo.run(label,()=>S.session.undistract(id))
  else patchDistraction(id,log=>log.filter(d=>id?d.id!==id:d.time!==at),label)
  draw();land(near)
 },
 more:()=>{const n=rowsShown().length;state.days+=14;redrawTimeline();(rowsShown()[n]||host.querySelector('.f10-days [data-act=more]'))?.focus({preventScroll:true})},
 clear:()=>{Object.assign(state,{query:'',subject:'',date:''});draw();toSearch()},
 'clear-one':el=>{const key=el.dataset.filter;state[key]=key==='kind'?'all':'';draw();toSearch()}
}
const flip=box=>{if(box.dataset?.switch)S.settings.set('logChecks.'+box.dataset.switch,box.checked,'Record check '+(box.checked?'on':'off'))}
kit.on(host,'click','[data-act]',el=>acts[el.dataset.act]?.(el))
kit.on(host,'click','[data-kind]',el=>{state.kind=el.dataset.kind;state.days=14;draw()})
kit.on(host,'click','[data-week][aria-pressed]',el=>{state.week=el.dataset.week;draw()})
kit.on(host,'click','[data-session]',(el,e)=>{
 if(e.target.closest('button,a,input,select,textarea,label,form,summary,.f10-more'))return
 const id=el.dataset.session
 state.open=state.open===id?null:id;state.edit=null;draw()
})
host.addEventListener('keydown',e=>{
 const t=/** @type {HTMLElement} */(e.target)
 if(t.closest('.st-inline'))return
 const form=t.closest('form')
 if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)&&form){e.preventDefault();return form.requestSubmit()}
 if(e.key==='Escape'&&form?.dataset.form==='correct'){e.preventDefault();return acts['correct-cancel']()}
 if(e.key==='Escape'&&form?.dataset.form==='logit'){e.preventDefault();return acts['logit-cancel']()}
 if(!t.dataset.session)return
 if(e.key==='Enter'){e.preventDefault();state.open=state.open===t.dataset.session?null:t.dataset.session;state.edit=null;draw()}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  const rows=/** @type {HTMLElement[]} */([...host.querySelectorAll('[data-session]')])
  const next=rows[rows.indexOf(t)+(e.key==='ArrowDown'?1:-1)]
  if(next){e.preventDefault();next.focus()}
 }
})
const onRow=e=>!!(e.target instanceof HTMLElement&&e.target.dataset.session)
S.keys.register({key:'c',scope:'logs',label:'Correct the focused session',when:onRow,run:e=>startCorrect(e.target.dataset.session)})
for(const key of['Delete','Backspace'])S.keys.register({key,scope:'logs',label:'Remove the focused session',when:onRow,run:e=>removeSession(e.target.dataset.session)})
// Typing shows at once that the answers are a draft, without a redraw.
function draftSigns(form,from){
 const note=form.querySelector('[data-draft-note]'),clear=form.querySelector('[data-act=week-clear]')
 if(note){note.querySelector('span').textContent=draftLine(from);note.classList.toggle('fx-warn',!!held.week[from])}
 if(note)note.hidden=!(weekRow(from)?.facts?unsaved(from):hasText(draftOf(from)))
 if(clear)clear.hidden=!hasText(draftOf(from))
}
host.addEventListener('input',e=>{
 const t=/** @type {HTMLInputElement} */(e.target),form=t.closest('form')
 if(t.name==='query'){state.query=t.value;state.days=14;redrawTimeline();return sayFound()}
 if(t.dataset.draft==='note'){state.note=t.value;form.querySelector('[data-count]').textContent=t.value.length+' / 2000'}
 else if(t.dataset.draft==='week'){const from=t.dataset.week;putDraft('week',from,{[t.name]:t.value});keepDraft();draftSigns(form,from)}
 else if(form?.dataset.form==='correct'&&state.edit)state.edit.values[t.name]=t.value
 else if(form?.dataset.form==='logit'&&state.logIt)state.logIt[t.name]=t.value
})
host.addEventListener('change',e=>{
 const t=/** @type {HTMLInputElement} */(e.target)
 if(t.name==='fsubject'){state.subject=t.value;state.days=14;draw()}
 else if(t.name==='fdate'){state.date=t.value;draw()}
 else if(t.name==='noteSubject')state.noteSubject=t.value
 else flip(t)
})
host.addEventListener('submit',e=>{
 e.preventDefault()
 const form=/** @type {HTMLFormElement} */(e.target),type=form.dataset.form
 if(type==='note')saveNote()
 else if(type==='logit')saveLogIt(form)
 else if(type==='week'){clearTimeout(draftTimer);saveWeek(form.dataset.week,answersIn(form,form.dataset.week))}
 else if(type==='correct'){
  const id=form.dataset.sid,open=state.edit
  state.edit=null
  const r=saveCorrection(form)
  if(!r.ok){state.edit=open;form.querySelector('[data-error]').textContent=r.problem;return}
  draw();host.querySelector('[data-session="'+CSS.escape(id)+'"]')?.focus()
 }
})

// ---------- Connections ----------

S.logbook={open:openLog,review:showReview,daily:openDaily,checks}
S.onOpen('logs',target=>{
 Object.assign(state,{kind:'all',query:'',subject:'',date:''})
 if(target.kind==='session'&&target.record){state.open=target.record.id;state.days=Math.max(state.days,buildDays().findIndex(d=>d.key===S.sessions.day(target.record))+1)}
 if(target.kind==='note'&&target.record&&!target.record.pinned){const key=localDate(new Date(target.record.createdAt));state.days=Math.max(state.days,buildDays().findIndex(d=>d.key===key)+1)}
 draw()
})
// Opening a record moves focus to its row first.
const openThen=(target,fn)=>{S.open(target);requestAnimationFrame(()=>requestAnimationFrame(fn))}
S.actions.register('session',s=>[{id:'correct',label:'Correct',letter:'C',run:()=>openThen({kind:'session',id:s.id},()=>startCorrect(s.id))},{id:'remove',label:'Remove',letter:'R',danger:true,run:()=>S.sessions.remove(s.id)}])
S.actions.register('note',n=>[{id:'edit',label:'Edit',letter:'E',run:()=>openThen({kind:'note',id:n.id},()=>startEdit(n.id,'text'))},{id:'subject',label:'Change subject',letter:'S',detail:n.subject,run:()=>openThen({kind:'note',id:n.id},()=>startEdit(n.id,'subject'))},
 {id:'link',label:'Link',letter:'L',run:()=>linkSheet(n.id)},{id:'delete',label:'Remove',letter:'D',danger:true,run:()=>removeNote(n.id)}])
S.actions.register('subject',x=>({id:'log',label:'Log time',letter:'L',run:()=>openLog({subjectId:x.id})}))
S.commands.register({id:'log-time',title:'Log time',words:['log','study time','add session'],preview:()=>'Add a past study session',run:()=>openLog()})
S.commands.register({id:'daily-review',title:'Daily review',words:['reflect','review today'],preview:()=>'Write today’s review',run:()=>openDaily()})
S.commands.register({id:'weekly-review',title:'Weekly review',words:['review week'],preview:()=>'Open this week’s review',run:()=>showReview()})
S.places[WEEKS]=(rows,map)=>rows.map(r=>Array.isArray(r.facts?.subjects)?{...r,facts:{...r.facts,subjects:r.facts.subjects.map(x=>({...x,subject:map(x.subject)}))}}:r)

// Older code calls these names. Each one forwards to the page above.
Object.assign(window,{
 renderSessionLog:schedule,
 renderSubjectNotes:schedule,
 renderTimerHistory:schedule,
 renderMilestones:schedule,
 updatePomodoroStats:schedule,
 loadWeeklyReview:schedule,
 saveWeeklyReview:()=>saveWeek(),
 debounceSaveReview:keepDraft,
 checkDailyReview:promptDaily,
 showDailyReviewPrompt:()=>openDaily(),
 saveDailyReview:saveDaily,
 skipDailyReview(){asked(today());daily?.sheet.close()},
 saveQuickNote:saveNote,
 deleteNote:removeNote,
 filterNotesBySubject(subject){state.subject=subject==='all'?'':subject;state.kind='notes';draw()},
 findNotes(){state.query=/** @type {HTMLInputElement} */(document.getElementById('notesSearch'))?.value||state.query;draw()},
 moreNotes(){state.days+=14;draw()},
 updateCharCount(){const el=host.querySelector('[data-count]');if(el)el.textContent=state.note.length+' / 2000'},
 // The stored log keeps every day. The older loader empties it in memory each morning.
 updateDistractionDisplay(){
  const stored=S.read(DIST,null)
  if(stored?.log){
   const count=stored.log.filter(d=>localDate(new Date(d.time))===today()).length
   distractions={...stored,date:today(),count}
   // The count is for today, and an edit elsewhere may have counted every kept row.
   if(stored.date===today()&&stored.count!==count)S.write(DIST,distractions)
  }
  const el=document.getElementById('distractionCount');if(el)el.textContent=String(distractions.count)
  schedule()
 }
})
window.updateDistractionDisplay()

// The single weekly review from before becomes the first saved row.
if(localStorage.getItem(WEEKS)===null){
 const old=S.read('analyticsState_v4',{}).weeklyReview
 if(hasText(old)){
  const from=S.week().from
  S.device.set('f10-before-weeks',localStorage.getItem('analyticsState_v4'))
  S.write(WEEKS,[{id:from,from,to:P.addDays(from,6),facts:null,answers:{workedWell:old.workedWell||'',improve:old.improve||'',focus:old.focus||''},savedAt:0,versions:[]}])
 }
}
if(localStorage.getItem(DAILY)===null)localStorage.removeItem(DRAFTS)
S.on(null,schedule)
S.on([DAILY],()=>{if(localStorage.getItem(DAILY)===null){held.week={};held.daily={}}})
// The reviews of another tab show here at once, so no answer is written over unseen.
addEventListener('storage',e=>{
 if(e.key!==null&&![DRAFTS,DAILY,WEEKS].includes(e.key))return
 for(const from of new Set([...host.querySelectorAll('form[data-form=week]')].map(f=>f.dataset.week)))fillWeek(from,false)
 daily?.sync()
 schedule()
})

// The settings loader merges, so an undone switch would otherwise stay in memory.
S.onRefresh(['settings_v4'],()=>{if(!S.read('settings_v4',{}).logChecks)delete settings.logChecks})
document.addEventListener('studyview',e=>{if(/** @type {CustomEvent} */(e).detail==='logs')draw(true)})
new MutationObserver(()=>{if(stale&&visible())draw(true)}).observe(document.getElementById('logsSection'),{attributes:true,attributeFilter:['class']})
let minute=''
S.tick(now=>{
 // Planned blocks end and days turn over while the page is open.
 const key=localDate(now)+now.getHours()+':'+Math.floor(now.getMinutes()/5)
 if(key!==minute){minute=key;schedule()}
 promptDaily()
 // Answers that had no room are stored as soon as there is some.
 if((Object.keys(held.week).length||Object.keys(held.daily).length)&&storeDrafts()){daily?.sync();schedule()}
})
draw()
})()
