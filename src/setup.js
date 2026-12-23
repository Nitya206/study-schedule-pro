// F11. Settings, subjects, term, targets and data safety. Every setting saves as it changes.
;(()=>{
const S=Study,ui=S.ui,kit=S.kit,esc=ui.esc,P=S.planner,T=S.targets
if(!S.replaced.has('F11'))return
const host=S.host('F11')
const WEEKDAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],ORDER=[1,2,3,4,5,6,0]
const COLOURS=[['#5b8def','Blue'],['#4ecdc4','Teal'],['#f0a05a','Orange'],['#ef6b6b','Coral'],['#ffd166','Yellow'],['#f472b6','Pink'],['#38bdf8','Sky'],['#e0915a','Clay'],['#a78bfa','Violet'],['#8bc34a','Green'],['#ff7eb6','Rose'],['#94a3b8','Slate']]
const ACCENTS=[['blue','Blue','#5b8def'],['green','Green','#1fa37a'],['purple','Purple','#8b5cf6'],['orange','Orange','#e8731f'],['pink','Pink','#db4f8b']]
const TYPES=[['','Not set'],['theory','Theory'],['theory_practical','Theory and practical'],['practical','Practical only']]
const SECTIONS={plan:['schedule','todos','timer','exams','attendance','marks'],review:['srs','analytics','logs']}
const legacyKey=id=>({timer:'lobdell',exams:'exam'})[id]||id
const DEFAULTS={pomodoroDuration:45,breakDuration:10,defaultBuffer:'',weekStart:'monday',autoHideCompleted:false,showTimeRemaining:true,notifyBlockStart:true,notifyBreaks:true,notifySounds:false,reminderBefore:5,themeMode:'dark',accentColor:'blue',fontSize:'medium',reducedMotion:false,autoDailyReview:true}
const GOALS={0:4,1:8,2:8,3:8,4:8,5:8,6:6}

const state={query:'',errors:{},typed:{},open:new Set(),add:{code:'',hours:''},paste:'',pasteOpen:false,draft:null,hold:{},points:null,lastDownload:0,firstSeen:0,space:null,persisted:null,expanded:new Set(),page:null,busy:false}

// ---------- Small helpers ----------

const read=S.read,write=S.write,run=S.undo.run
const today=()=>localDate()
const short=key=>ui.date(key)
const hrs=n=>Math.round(n*100)/100+' h'
const goals=()=>({...GOALS,...settings.dailyGoalByDay})
const restDays=()=>[0,1,2,3,4,5,6].filter(S.isRest)
const pins=()=>Array.isArray(settings.goalPins)?settings.goalPins.map(Number):[0,1,2,3,4,5,6]
const persist=()=>write('settings_v4',settings)
const live=()=>S.subjects.list()
const subjectTotal=()=>live().reduce((n,x)=>n+(+x.weeklyHours||0),0)
const mode=()=>settings.weeklyTargetMode||'sum'
const pulse=key=>requestAnimationFrame(()=>{const el=host.querySelector('[data-row="'+CSS.escape(key)+'"]');if(el)studyPulse(el)})

// ---------- Appearance and other preferences in memory ----------

function applyPrefs(){
 Object.assign(smartFeatures,pick(read('smartFeatures_v5',{}),['autoHideCompleted','adaptiveReminders','breakReminders'],{autoHideCompleted:true,adaptiveReminders:true,breakReminders:true}))
 Object.assign(accessibilitySettings,pick(read('accessibilitySettings_v5',{}),['highContrastMode','reduceMotion','keyboardNavigationHints'],{highContrastMode:false,reduceMotion:false,keyboardNavigationHints:true}))
 hapticsEnabled=localStorage.getItem('hapticsEnabled')!=='false'
 timerSound=localStorage.getItem('timerSound')||'beep'
 const view=localStorage.getItem('viewMode')==='compact'?'compact':'normal'
 currentViewMode=view
 document.body.classList.toggle('compact-mode',view==='compact')
 document.body.classList.toggle('high-contrast',!!accessibilitySettings.highContrastMode)
 applyVisual()
}
const pick=(from,keys,fallback)=>Object.fromEntries(keys.map(k=>[k,from?.[k]??fallback[k]]))
function applyVisual(){
 const root=document.documentElement
 const size=settings.fontSize||'medium'
 root.style.fontSize=({small:'14px',large:'18px'})[size]||'16px'
 // Sizes written in px follow this scale.
 root.style.setProperty('--fs',({small:'.9',large:'1.15'})[size]||'1')
 currentFontSize=size==='medium'?'normal':size
 document.body.classList.remove('font-size-small','font-size-large')
 if(size!=='medium')document.body.classList.add('font-size-'+size)
 const still=settings.reducedMotion||accessibilitySettings.reduceMotion
 for(const[name,ms]of[['--duration-fast',150],['--duration-normal',300],['--duration-slow',500]])root.style.setProperty(String(name),(still?0:ms)+'ms')
 window.paintMode?.()
 syncLegacy()
 try{updatePreferences()}catch{}
}
// Older code still reads these hidden fields.
function syncLegacy(){
 for(const id of ['weeklyGoal','pomodoroDuration','breakDuration','defaultBuffer','weekStart','reminderBefore','accentColor','fontSize']){
  const el=document.getElementById(id),v=settings[id]??DEFAULTS[id]
  if(el instanceof HTMLInputElement||el instanceof HTMLSelectElement){if(v!==undefined)el.value=String(v)}
 }
 for(const id of ['autoHideCompleted','showTimeRemaining','notifyBlockStart','notifyBreaks','notifySounds','reducedMotion','autoDailyReview']){
  const el=document.getElementById(id);if(el instanceof HTMLInputElement)el.checked=!!(settings[id]??DEFAULTS[id])
 }
}
// What has to repaint elsewhere after a settings change.
function ripple(){
 syncLegacy()
 S.quietly(()=>{
  hideCompleted=!!settings.autoHideCompleted
  for(const fn of [initializeNotifications,renderDayNav,renderSchedule,renderTodos,()=>window.updateStreak(),()=>window.v8RenderProgress?.()])try{fn()}catch{}
 })
 applyVisual()
}

// ---------- Writing settings ----------

function put(key,value,label){
 if(settings[key]===value)return
 run(label,()=>{settings[key]=value;persist();ripple()})
 pulse(key)
}
const feature=(key,value,label)=>run(label,()=>{smartFeatures[key]=value;saveSmartFeatures();S.quietly(()=>renderTodos())})
const access=(key,value,label)=>run(label,()=>{accessibilitySettings[key]=value;saveAccessibilitySettings();applyPrefs()})
const motion=on=>run(on?'Motion reduced':'Motion restored',()=>{settings.reducedMotion=on;persist();accessibilitySettings.reduceMotion=on;saveAccessibilitySettings();applyVisual()})
function theme(value){
 run('Theme changed',()=>{chooseMode(value);persist()},{message:'Theme: '+(value==='auto'?'System':value==='dark'?'Dark':'Light')})
}
function textSize(value){
 run('Text size changed',()=>{settings.fontSize=value;persist();localStorage.setItem('fontSize',value==='medium'?'normal':value);applyVisual()})
}
function sound(value){
 run('Timer sound changed',()=>{
  timerSound=value;localStorage.setItem('timerSound',value)
  const focus=read('study_focus_prefs_v1',null)
  if(focus)write('study_focus_prefs_v1',{...focus,sound:value})
 })
 if(value!=='none')try{playTimerSound(value)}catch{}
}

// ---------- Daily goals and weekly target ----------

// Unpinned study days share what the pinned days leave of the weekly target.
function share(map,pinned,rest,target){
 const free=ORDER.filter(d=>!pinned.includes(d)&&!rest.includes(d))
 if(!free.length)return map
 const left=target-ORDER.filter(d=>pinned.includes(d)&&!rest.includes(d)).reduce((n,d)=>n+(+map[d]||0),0)
 const halves=Math.max(free.length,Math.round(left*2)),base=Math.floor(halves/free.length),extra=halves-base*free.length
 free.forEach((d,i)=>{map[d]=Math.min(16,(base+(i<extra?1:0))/2)})
 return map
}
function writeGoals(label,map,pinned,rest){
 const met=S.streak().todayMet,now=new Date().getDay()
 const result=run(label,()=>{
  settings.dailyGoalByDay=map
  settings.goalPins=pinned
  settings.restDays=rest
  settings.dailyGoal=getTodayGoal(map,now)
  persist();ripple()
 },{toast:false})
 if(!result.ok)return
 const after=S.streak().todayMet
 showToast(label+'. The Hub study gate and your streak use it.'+(met===after?'':after?' Today now counts for the streak.':' Today no longer counts for the streak.'),'success',{label:'Undo',fn:result.undo})
}
function setGoal(day,hours){
 const map=goals(),rest=restDays().filter(d=>d!==day),pinned=[...new Set([...pins(),day])]
 map[day]=hours
 writeGoals(WEEKDAYS[day]+' goal is '+hrs(hours),share(map,pinned,rest,T.week(today()).hours),pinned,rest)
 pulse('goals')
}
async function setRest(day,on){
 const map=goals()
 if(on&&!(await ui.confirm({title:'Make '+WEEKDAYS[day]+' a rest day?',body:'This app asks for no study on '+WEEKDAYS[day]+'s, and the day neither adds to nor ends a streak. Hub pages show a normal goal on this day.',action:'Make it a rest day'})))return draw()
 const rest=on?[...new Set([...restDays(),day])]:restDays().filter(d=>d!==day)
 // The stored goal stays above zero, because Hub pages read zero as missing.
 if(!(+map[day]>0))map[day]=+settings.dailyGoal>0?+settings.dailyGoal:GOALS[day]
 writeGoals(WEEKDAYS[day]+(on?' is a rest day':' is a study day'),share(map,pins(),rest,T.week(today()).hours),pins(),rest)
}
function split(){
 const rest=restDays()
 writeGoals('Daily goals split from the weekly target',share(goals(),rest.slice(),rest,T.week(today()).hours),rest.slice(),rest)
}
// weeklyGoal always holds the number in force, because older code reads it.
// Only the two target fields are written, so a newer stored copy keeps its other values.
function syncTarget(){
 const saved=read('settings_v4',null)||settings,sum=subjectTotal(),next={}
 if(!saved.weeklyTargetMode){
  if(!sum)return
  const own=saved.weeklyGoal!=null&&+saved.weeklyGoal!==sum&&(+saved.weeklyGoal!==56||state.hadSubjects)
  next.weeklyTargetMode=own?'override':'sum'
  if(!own)next.weeklyGoal=sum
 }else if(saved.weeklyTargetMode==='sum'&&+saved.weeklyGoal!==sum)next.weeklyGoal=sum
 if(!Object.keys(next).length)return
 Object.assign(settings,next)
 write('settings_v4',{...saved,...next})
 syncLegacy()
}
const useSum=()=>run('Weekly target follows your subjects',()=>{settings.weeklyTargetMode='sum';settings.weeklyGoal=subjectTotal();persist();ripple()})
const useOwn=hours=>run('Weekly target is '+hrs(hours),()=>{settings.weeklyTargetMode='override';settings.weeklyGoal=hours;persist();ripple()})

// ---------- Smart behaviour ----------

const RULES={examAhead:['Exam ahead','Raises a subject by 20% for each week until an exam that is 14 days away or less.'],steadyGap:['Steady gap','After three full weeks more than 25% off target, moves the target 10% towards what you do.']}
const smart=()=>({examAhead:true,steadyGap:true,...settings.smartRules})
const reason=x=>x.rule==='exam'?'Exam on '+short(x.data.date):'Last three weeks: '+x.data.weeks.map(h=>hrs(Math.round(h*10)/10)).join(', ')
function accept(suggestion,start=S.week().from,value=suggestion.to){
 const x=S.subjects.get(suggestion.subjectId)
 if(!x)return{ok:false}
 return run(x.code+' target is '+hrs(value)+(suggestion.rule==='exam'?' this week':''),()=>{
  if(suggestion.rule==='exam')T.setWeek(start,x.id,value)
  else S.subjects.update(x.id,{weeklyHours:value,targetSource:'accepted'})
  settings.smartLog=[...(settings.smartLog||[]),{id:S.uid('sm-'),rule:suggestion.rule==='exam'?'examAhead':'steadyGap',subjectId:x.id,week:start,from:suggestion.from,to:value,at:Date.now()}].slice(-20)
  persist()
  syncTarget()
 })
}
T.accept=accept
function undoRule(id){
 const row=(settings.smartLog||[]).find(r=>r.id===id);if(!row)return
 const x=S.subjects.get(row.subjectId)
 const now=row.rule==='examAhead'?read('study_week_targets_v1',{})[row.week]?.[row.subjectId]:+x?.weeklyHours
 if(!x||now!==row.to)return showToast('This target was edited again, so it was left as it is.','warning')
 run(x.code+' target is back to '+hrs(row.from),()=>{
  if(row.rule==='examAhead')T.clearWeek(row.week,x.id)
  else S.subjects.update(x.id,{weeklyHours:row.from,targetSource:'student'})
  settings.smartLog=settings.smartLog.map(r=>r.id===id?{...r,undone:Date.now()}:r)
  persist()
  syncTarget()
 })
}

// ---------- Subjects ----------

const usage=id=>S.subjects.usage(id)
const WORDS={tasks:'task',exams:'exam',cards:'card',notes:'note',sessions:'study session',attendance:'attendance course',marks:'marks course',blocks:'timetable block'}
const counts=u=>Object.entries(WORDS).filter(([k])=>u[k]).map(([k,w])=>ui.plural(u[k],w))
const list=items=>items.length<2?items.join(''):items.slice(0,-1).join(', ')+' and '+items.at(-1)

async function rename(id,value){
 const x=S.subjects.get(id),to=String(value).trim()
 if(!x||to===x.code)return clear('code:'+id)
 const other=live().concat(S.subjects.list({archived:true})).find(s=>s.id!==id&&s.code.toLowerCase()===to.toLowerCase())
 if(other){clear('code:'+id);return merge(id,other.id)}
 const problem=S.subjects.problem(to,id)
 if(problem)return fail('code:'+id,problem,to)
 const moved=counts(usage(id))
 if(moved.length&&!(await ui.confirm({title:'Rename '+x.code+' to '+to+'?',body:'This also updates '+list(moved)+'. '+x.code+' still finds this subject when you type it.',action:'Rename'})))return clear('code:'+id)
 delete state.errors['code:'+id];delete state.typed['code:'+id]
 S.subjects.rename(id,to)
 schedule()
}
async function merge(fromId,toId){
 const from=S.subjects.get(fromId)
 if(!from)return
 if(!toId){
  const others=S.subjects.list({archived:true}).filter(x=>x.id!==fromId)
  const v=await ui.form({title:'Merge '+from.code,body:'Choose the subject to keep.',action:'Next',fields:[{name:'to',label:'Keep',type:'select',options:others.map(x=>[x.id,x.code+(x.name?' · '+x.name:'')])}]})
  if(!v)return
  toId=v.to
 }
 const to=S.subjects.get(toId),moved=counts(usage(fromId))
 if(!(await ui.confirm({title:'Merge '+from.code+' into '+to.code+'?',body:to.code+' is kept, with its '+hrs(+to.weeklyHours||0)+' weekly target. '+(moved.length?list(moved)+' move to '+to.code+'. ':from.code+' has no records to move. ')+from.code+' and its '+hrs(+from.weeklyHours||0)+' target are removed.',action:'Merge'})))return draw()
 await protect('Before merging '+from.code+' into '+to.code)
 run(from.code+' merged into '+to.code,()=>{
  S.subjects.move(fromId,toId)
  const weeks=structuredClone(read('study_week_targets_v1',{}))
  let changed=false
  for(const week of Object.values(weeks))if(week[fromId]!=null){week[toId]??=week[fromId];delete week[fromId];changed=true}
  if(changed)write('study_week_targets_v1',weeks)
  syncTarget()
 })
 closePage()
 schedule()
}
async function archive(id){
 const x=S.subjects.get(id),kept=counts(usage(id))
 if(!(await ui.confirm({title:'Archive '+x.code+'?',body:'It leaves subject lists, and the weekly total drops by '+hrs(+x.weeklyHours||0)+'. '+(kept.length?'Its '+list(kept)+' stay.':'It has no records yet.'),action:'Archive'})))return
 run(x.code+' archived',()=>{S.subjects.archive(id);syncTarget()})
 closePage()
}
const restore=id=>run(S.subjects.get(id).code+' restored',()=>{S.subjects.archive(id,false);syncTarget()})
function remove(id){
 const x=S.subjects.get(id),kept=counts(usage(id)),others=S.subjects.list({archived:true}).length>1
 const go=()=>{sheet.close();run(x.code+' removed. Its records were kept.',()=>{S.subjects.remove(id);syncTarget()});closePage()}
 const sheet=ui.sheet({title:'Remove '+x.code+'?',kind:'ask',
  content:'<p>'+esc(kept.length?x.code+' is used by '+list(kept)+'. Removing the subject keeps those records under the code '+x.code+'.':x.code+' has no records.')+'</p>'+(x.archived?'':'<p>Archiving hides it and keeps everything linked.</p>'),
  actions:[{label:'Cancel'},
   ...(x.archived?[]:[{label:'Archive instead',primary:true,run:()=>{sheet.close();archive(id)}}]),
   ...(kept.length&&others?[{label:'Move records',run:()=>{sheet.close();merge(id)}}]:[]),
   {label:'Remove subject only',danger:true,run:go}]})
 sheet.el.querySelector('footer button').focus()
}
const reorder=(id,index)=>{
 const ids=live().map(x=>x.id)
 ids.splice(ids.indexOf(id),1);ids.splice(index,0,id)
 S.subjects.reorder(ids)
}
function colourMenu(anchor,id){
 const x=S.subjects.get(id)
 ui.popover(anchor,(el,close)=>{
  el.classList.add('f11-swatches')
  for(const[value,name]of COLOURS){
   const b=document.createElement('button')
   b.type='button';b.title=name;b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',String(value===x.color));b.style.setProperty('--tone',value)
   b.onclick=()=>{close();S.subjects.update(id,{color:value});refreshPage()}
   el.append(b)
  }
 },{label:'Colour for '+x.code})
}
function addSubjectRow(){
 const code=state.add.code.trim()
 const hours=state.add.hours===''?4:+state.add.hours
 let problem=!code?'Enter a subject code':S.subjects.problem(code)
 if(!problem&&!(hours>=0&&hours<=60))problem='Use 0 to 60 hours'
 if(problem){state.errors.add=problem;return draw()}
 delete state.errors.add
 state.add={code:'',hours:''}
 S.subjects.add({code,weeklyHours:hours,targetSource:'student'})
 draw()
 host.querySelector('[data-k="add:code"]')?.focus()
}

// ---------- Subject page ----------

const unlinkers={
 task:id=>{const t=todos.find(x=>String(x.id)===id);t.subject='Other';delete t.subjectId;saveTodosState();renderTodos()},
 exam:id=>{const x=exams.find(e=>String(e.id)===id);x.subject='Other';delete x.subjectId;write('exams_v1',exams);S.quietly(()=>renderExamCountdown())},
 note:id=>{const n=quickNotes.find(x=>String(x.id)===id);n.subject='General';delete n.subjectId;write('quickNotes_v1',quickNotes);S.quietly(()=>renderSubjectNotes())},
 session:id=>S.sessions.correct(id,{subject:'Other'},{toast:false}),
 block:id=>{for(const day of Object.values(scheduleData))for(const b of day.slots)if(String(b.id)===id)delete b.subjectId;saveScheduleState();S.quietly(()=>renderSchedule())}
}
function linked(x){
 const mine=r=>r.subjectId===x.id||r.subject===x.code
 const named=r=>r.subjectId===x.id||String(r.name).split(':')[0].trim().toLowerCase()===x.code.toLowerCase()
 const deck=Object.entries(window.v7?.srs?.[x.code]||{})
 /** @type {[string,any[]][]} */
 const groups=[
  ['Attendance courses',(attendanceState.subjects||[]).filter(named).map(c=>({open:'course:'+c.id,title:c.name}))],
  ['Marks courses',(marksState.semesters||[]).flatMap(t=>t.subjects||[]).filter(named).map(c=>({open:'mark:'+c.id,title:c.name}))],
  ['Exams',exams.filter(mine).map(e=>({open:'exam:'+e.id,title:[e.name||e.kind||'Exam',e.date&&short(e.date)].filter(Boolean).join(' · '),unlink:['exam',e.id]}))],
  ['Flashcard deck',deck.length?[{open:'card:'+(deck[0][1].id??deck[0][0]),title:ui.plural(deck.length,'card')}]:[]],
  ['Tasks',todos.filter(mine).map(t=>({open:'task:'+t.id,title:t.task,unlink:['task',t.id]}))],
  ['Notes',quickNotes.filter(mine).map(n=>({open:'note:'+n.id,title:n.text,unlink:['note',n.id]}))],
  ['Timetable blocks',ORDER.flatMap(d=>(scheduleData[WEEKDAYS[d].toLowerCase()]?.slots||[]).filter(b=>b.subjectId===x.id).map(b=>({open:'feature:schedule',title:WEEKDAYS[d]+' '+b.time,unlink:b.id!=null&&['block',b.id]})))],
  ['Study sessions',S.sessions.list({subject:x.code}).map(s=>({open:'session:'+s.id,title:short(S.sessions.day(s))+' · '+ui.hours(s.durationSec),unlink:['session',s.id]}))]
 ]
 return groups.filter(([,rows])=>rows.length)
}
function pageHtml(x){
 const groups=linked(x)
 const aliases=(x.aliases||[]).map(a=>'<span class="st-chip"><span>'+esc(a)+'</span><button type="button" data-alias="'+esc(a)+'" aria-label="Remove other name '+esc(a)+'">×</button></span>').join('')
 return'<div class="f11-page"><label class="f11-field">Course name<input class="fx-input" data-p="name" value="'+esc(x.name||'')+'"></label>'+
  '<label class="f11-field">Course type<select class="fx-input" data-p="type">'+TYPES.map(([v,l])=>'<option value="'+v+'"'+((x.type||'')===v?' selected':'')+'>'+l+'</option>').join('')+'</select></label>'+
  '<div class="f11-field">Other names that find this subject<div class="f11-chips">'+(aliases||'<small>None yet</small>')+'</div><div class="f11-inline"><input class="fx-input" data-p="alias" aria-label="Add another name" placeholder="Add a name, such as DSA">'+kit.button('Add',{attrs:{'data-addalias':true}})+'</div></div>'+
  '<p class="fx-note">Studied so far: '+esc(ui.hours(S.sessions.total({subject:x.code})))+'</p>'+
  (groups.length?groups.map(([title,rows])=>'<section><h3>'+esc(title)+' <small>'+rows.length+'</small></h3><ul class="fx-list">'+rows.slice(0,6).map(r=>'<li class="fx-row"><span class="grow title">'+esc(r.title)+'</span>'+kit.button('Open',{kind:'quiet',small:true,attrs:{'data-open':r.open}})+(r.unlink?kit.button('Unlink',{kind:'quiet',small:true,attrs:{'data-cut':r.unlink[0]+':'+r.unlink[1]}}):'')+'</li>').join('')+'</ul>'+(rows.length>6?'<p class="fx-note">And '+(rows.length-6)+' more</p>':'')+'</section>').join(''):'<p class="fx-note">Nothing is linked to this subject yet.</p>')+'</div>'
}
function refreshPage(){
 const p=state.page;if(!p)return
 const x=S.subjects.get(p.id)
 if(!x)return closePage()
 if(p.sheet.body.contains(document.activeElement)&&document.activeElement.matches('input,select'))return
 p.sheet.body.innerHTML=pageHtml(x)
}
const closePage=()=>state.page?.sheet.close()
function openPage(id){
 closePage()
 const x=S.subjects.get(id);if(!x||x.reserved)return
 const sheet=ui.sheet({title:x.code,kind:'panel',content:pageHtml(x),onClose:()=>{state.page=null}})
 state.page={id,sheet}
 const fresh=()=>{sheet.body.innerHTML=pageHtml(S.subjects.get(id))}
 const addAlias=()=>{
  const input=sheet.body.querySelector('[data-p=alias]'),value=input.value.trim(),now=S.subjects.get(id)
  if(!value)return
  const other=S.subjects.resolve(value)
  if(other.id&&other.id!==id)return showToast(value+' already finds '+other.subject.code,'warning')
  S.subjects.update(id,{aliases:[...new Set([...(now.aliases||[]),value])]});fresh()
 }
 sheet.body.addEventListener('change',e=>{
  const field=e.target.dataset?.p
  if(field==='name'||field==='type')S.subjects.update(id,{[field]:e.target.value.trim()||undefined})
 })
 sheet.body.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||!e.target.matches('input'))return
  e.preventDefault()
  if(e.target.dataset.p==='alias')addAlias();else e.target.blur()
 })
 sheet.body.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return
  if('addalias'in b.dataset)addAlias()
  if(b.dataset.alias){S.subjects.update(id,{aliases:S.subjects.get(id).aliases.filter(a=>a!==b.dataset.alias)});fresh()}
  if(b.dataset.cut){
   const[kind,...rest]=b.dataset.cut.split(':')
   run('Unlinked from '+S.subjects.get(id).code+'. The record was kept.',()=>S.quietly(()=>unlinkers[kind](rest.join(':'))))
   fresh()
  }
 })
}
S.onOpen('settings',target=>{
 if(target.kind==='subject'&&target.record)setTimeout(()=>openPage(String(target.id)))
 else if(target.action)setTimeout(()=>focusSetting(target.action))
})

// ---------- Setup draft ----------

const CODE=/^([A-Za-z]{2,4})[ -]?(\d{3}[A-Za-z]?)(?![A-Za-z0-9])/
const tight=text=>String(text).toLowerCase().replace(/[^a-z0-9]/g,'')
const unit=u=>!u?'':/^h/i.test(u)?'hours':'credits'
function parseList(text){
 const portal=parseUMSMarks(text)
 if(portal.length)return{rows:portal.map(s=>({code:s.code,name:s.name.slice(s.name.indexOf(':')+1).trim(),from:'Portal marks'})),unread:[]}
 const rows=[],unread=[]
 for(const raw of String(text).split(/\n/)){
  const line=raw.replace(/\t/g,' ').replace(/^[\s•*\-–]+/,'').trim()
  if(!line)continue
  const tail=line.match(/^(.*?)(?:[\s,:=|]+(\d+(?:\.\d+)?)\s*(h|hrs?|hours?|cr|credits?)?)$/i)
  const body=(tail?tail[1]:line).trim(),number=tail?+tail[2]:null,kind=unit(tail?.[3])
  const coded=body.match(CODE)
  if(coded){
   const name=body.slice(coded[0].length).replace(/^[\s:,\-–|]+/,'').trim()
   const row={code:(coded[1]+coded[2]).toUpperCase(),name,from:'Your list'}
   if(number!=null){
    if(kind==='hours')row.hours=number
    else if(kind==='credits'||name)row.credits=number
    else row.number=number
   }
   rows.push(row)
  }else if(body.length<=24&&(number!=null||/^[A-Za-z][\w&+.]*$/.test(body))){
   const row={code:body.replace(/[:,=]+$/,''),name:'',from:'Your list'}
   if(number!=null)row[kind==='credits'?'credits':'hours']=number
   rows.push(row)
  }else unread.push(line)
 }
 return{rows,unread}
}
// Codes that other records already use.
function recordCodes(){
 const found=new Map()
 const add=(code,where,name='')=>{
  code=String(code||'').trim()
  if(!code||['other','general'].includes(code.toLowerCase())||code.length>24||S.subjects.byCode(code)||S.subjects.resolve(code).match==='alias')return
  const key=code.toLowerCase(),row=found.get(key)||{code,where,name}
  row.name||=name
  found.set(key,row)
 }
 const named=(x,where)=>{const[code,...rest]=String(x.name||'').split(':');if(CODE.test(code.trim()))add(code,where,rest.join(':').trim())}
 for(const t of marksState.semesters||[])for(const x of t.subjects||[])named(x,'Marks')
 for(const x of attendanceState.subjects||[])named(x,'Attendance')
 for(const x of exams)add(x.subject,'Exams')
 for(const x of todos)add(x.subject,'Tasks')
 for(const code of Object.keys(window.v7?.srs||{}))if(Object.keys(window.v7.srs[code]||{}).length)add(code,'Flashcards')
 return[...found.values()]
}
function buildDraft(){
 const{rows,unread}=parseList(state.paste),held=state.hold,records=recordCodes(),seen=new Set(),used=new Set()
 const taken=new Set(live().map(x=>x.color))
 const out=[]
 for(const r of rows){
  const key=tight(r.code),exact=records.find(x=>x.code.toLowerCase()===r.code.toLowerCase())
  const near=!exact&&records.find(x=>!used.has(x)&&(tight(x.code)===key||r.name&&x.name&&tight(x.name)===tight(r.name)))
  if(exact){used.add(exact);r.found=exact.where;r.name||=exact.name}
  if(near){used.add(near);r.near=near}
  out.push(r)
 }
 // Without a list, the draft starts from what the records hold.
 for(const x of records)if(!used.has(x))out.push({code:x.code,name:x.name,found:x.where,from:'Found in '+x.where,extra:true})
 const factor=+settings.studyHoursPerCredit||1.5,asCredits=held.number==='credits'
 const repeats={}
 for(const r of out){
  const base=tight(r.code)||r.code
  r.key=(repeats[base]=(repeats[base]||0)+1)>1?base+'#'+repeats[base]:base
  const edit=held[r.key]||{}
  if(r.number!=null)r[asCredits?'credits':'hours']=r.number
  for(const f of ['code','name','credits','hours','color'])if(edit[f]!==undefined)r[f]=edit[f]
  r.use=edit.use??true
  if(r.near){
   r.same=edit.same
   if(r.same){r.alias=r.near.code;r.name||=r.near.name}
  }
  r.hoursFrom=edit.hours!==undefined?'You':r.hours!=null?r.from:r.credits?'Suggested':'Not set'
  if(r.hours==null)r.hours=r.credits?Math.round(r.credits*factor*2)/2:0
  r.color||=COLOURS.map(c=>c[0]).find(c=>!taken.has(c))||COLOURS[out.indexOf(r)%12][0]
  taken.add(r.color)
  const code=String(r.code).trim()
  r.problem=!code?'Enter a code':S.subjects.byCode(code)?'Already added':S.subjects.problem(code)||(seen.has(code.toLowerCase())?'Listed twice':'')
  seen.add(code.toLowerCase())
 }
 return{rows:out,unread,ambiguous:out.find(r=>r.number!=null)}
}
const accepted=draft=>draft.rows.filter(r=>r.use&&!r.problem)
function setUp(){
 const draft=buildDraft(),rows=accepted(draft)
 if(!rows.length)return
 state.hadSubjects=live().length>0
 run('Term set up with '+ui.plural(rows.length,'subject'),()=>{
  for(const r of rows)S.subjects.add({code:String(r.code).trim(),weeklyHours:Math.max(0,Math.min(60,+r.hours||0)),name:r.name||undefined,credits:r.credits??undefined,color:r.color,
   targetSource:r.hoursFrom==='Suggested'?'credits':'student',...(r.alias&&{aliases:[r.alias]})})
  settings.setup={...settings.setup,started:true}
  persist()
  syncTarget()
  if(state.hold.split)split()
 })
 state.paste='';state.hold={};state.pasteOpen=false
 state.review?.close()
 navigator.storage?.persist?.().then(ok=>{state.persisted=ok;schedule()}).catch(()=>{})
 draw()
 host.querySelector('[data-row=next] button')?.focus()
}
function draftHtml(){
 const draft=buildDraft()
 if(!draft.rows.length&&!draft.unread.length)return''
 const n=accepted(draft).length,factor=+settings.studyHoursPerCredit||1.5,sum=accepted(draft).reduce((a,r)=>a+(+r.hours||0),0)
 const cell=(r,f,label,type='text')=>'<label class="f11-cell '+f+'"><span>'+label+'</span><input class="fx-input" type="'+type+'"'+(type==='number'?' min="0" step="0.5"':'')+' data-k="draft:'+esc(r.key)+':'+f+'" value="'+esc(r[f]??'')+'"></label>'
 return'<div class="f11-draft">'+
  (draft.ambiguous?'<div class="f11-ask" role="group" aria-label="What the numbers mean"><span>Is '+esc(draft.ambiguous.number)+' in '+esc(draft.ambiguous.code)+' hours a week, or credits?</span>'+kit.seg('unit',[{id:'hours',label:'Hours'},{id:'credits',label:'Credits'}],state.hold.number||'hours','Numbers are')+'</div>':'')+
  '<ul class="f11-draftList">'+draft.rows.map(r=>'<li class="f11-draftRow'+(r.problem||!r.use?' out':'')+'"><input type="checkbox" class="f11-check" data-k="draft:'+esc(r.key)+':use" aria-label="Include '+esc(r.code)+'"'+(r.use&&!r.problem?' checked':'')+(r.problem?' disabled':'')+'>'+
   '<button type="button" class="f11-dot" data-k="draft:'+esc(r.key)+':colour" data-draftcolour="'+esc(r.key)+'" style="--tone:'+esc(r.color)+'" aria-label="Colour for '+esc(r.code)+'"></button>'+
   cell(r,'code','Code')+cell(r,'name','Name')+cell(r,'credits','Credits','number')+
   '<span class="f11-target'+(r.hoursFrom==='Suggested'?' fx-proposed':'')+'">'+cell(r,'hours','Hours a week','number')+'</span>'+
   '<small class="f11-source">'+esc(r.problem||[r.found&&'Found in '+r.found,r.hoursFrom==='Suggested'?'Suggested: '+r.credits+' credits × '+factor:r.hoursFrom==='Not set'?'No target yet':'Target from '+(r.hoursFrom==='You'?'you':r.hoursFrom.toLowerCase())].filter(Boolean).join(' · '))+'</small>'+
   (r.near&&!r.problem?'<div class="f11-ask"><span>Same subject? '+esc(r.near.code)+' in '+esc(r.near.where)+'</span>'+kit.seg('same',[{id:r.key+'|1',label:'Same'},{id:r.key+'|0',label:'Different'}],r.same===undefined?'':r.key+'|'+(r.same?1:0),'Same subject')+'</div>':'')+'</li>').join('')+'</ul>'+
  (draft.unread.length?'<div class="f11-unread"><h3>Not understood</h3><ul>'+draft.unread.slice(0,8).map(l=>'<li>'+esc(l)+'</li>').join('')+'</ul></div>':'')+
  (draft.rows.some(r=>r.credits)?'<label class="f11-factor">Hours of study per credit <input class="fx-input" type="number" min="0.25" max="5" step="0.25" data-k="factor" value="'+factor+'"><small>App starting value. LPU does not set this.</small></label>':'')+
  '<p class="fx-note">Daily goals now: '+ORDER.map(d=>WEEKDAYS[d].slice(0,3)+' '+(S.isRest(d)?'rest':goals()[d])).join(', ')+'.</p>'+
  '<label class="f11-toggleLine"><input type="checkbox" class="f11-check" data-k="draft:split"'+(state.hold.split?' checked':'')+'> Split the '+esc(hrs(sum))+' weekly total across study days</label>'+
  '<div class="fx-actions">'+kit.button('Set up term',{kind:'primary',attrs:{'data-act':'setup','data-k':'setup',disabled:!n}})+'<small class="fx-note">'+ui.plural(n,'subject')+', '+esc(hrs(sum))+' a week</small></div></div>'
}
const narrow=matchMedia('(max-width:760px)')
narrow.addEventListener('change',()=>{state.review?.close();schedule()})
function pasteHtml(){
 const box='<textarea class="fx-input f11-paste" rows="4" data-k="paste" aria-label="Paste your subjects or portal marks" placeholder="Paste your course list or portal marks. For example:&#10;CSE205: Data Structures 4&#10;MTH166 6">'+esc(state.paste)+'</textarea>'
 return box+'<div data-part="'+(narrow.matches?'review':'draft')+'">'+(narrow.matches?reviewButton():draftHtml())+'</div>'
}
function reviewButton(){
 const draft=buildDraft(),n=draft.rows.length
 return n||draft.unread.length?'<div class="fx-actions">'+kit.button(n?'Check '+ui.plural(n,'subject'):'Check the list',{kind:'primary',attrs:{'data-act':'review','data-k':'act:review'}})+'</div>':''
}
// The draft and its button both follow the pasted text.
function paintDraft(){
 for(const root of [host,state.review?.body]){
  const draft=root?.querySelector('[data-part=draft]')
  if(draft)kit.draw(draft,draftHtml())
 }
 const button=host.querySelector('[data-part=review]')
 if(button)kit.draw(button,reviewButton())
}
function review(){
 const sheet=ui.sheet({title:'Check your subjects',content:'<div data-part="draft">'+draftHtml()+'</div>',onClose:()=>{state.review=null}})
 state.review=sheet
 sheet.el.dataset.feature='F11-draft'
 kit.on(sheet.body,'click','button',b=>click(b))
 kit.on(sheet.body,'change','[data-k]',el=>change(el))
}

// Setup steps stay on screen until each one is done or skipped.
/** @type {[string,string,() => boolean][]} */
const STEPS=[['term','Term dates',()=>!!P.term.current()],['timetable','Timetable',()=>P.hasTimetable()],['attendance','Attendance',()=>!!attendanceState.subjects?.length],['marks','Marks',()=>(marksState.semesters||[]).some(t=>t.subjects?.length)]]
function cardHtml(){
 const setup=settings.setup||{}
 if(!live().length){
  if(setup.skipped)return''
  return'<section class="fx-panel f11-setup" data-row="setup" data-find="setup first run paste term subjects"><header><h3>Set up your term</h3><div class="fx-actions">'+kit.button('Add one by one',{attrs:{'data-act':'onebyone','data-k':'onebyone'}})+kit.button('Skip',{kind:'quiet',attrs:{'data-act':'skipsetup','data-k':'skipsetup'}})+'</div></header>'+pasteHtml()+'</section>'
 }
 if(!setup.started)return''
 const skipped=setup.skippedSteps||[],open=STEPS.filter(([id,,done])=>!done()&&!skipped.includes(id))
 if(!open.length)return''
 return'<section class="fx-panel f11-setup" data-row="next" data-find="setup next step"><header><h3>Next step: '+esc(open[0][1])+'</h3></header><ol class="f11-steps">'+STEPS.map(([id,label,done])=>'<li class="'+(done()?'done':skipped.includes(id)?'skipped':id===open[0][0]?'now':'')+'"><span>'+esc(label)+'</span><small>'+(done()?'Done':skipped.includes(id)?'Skipped':'')+'</small></li>').join('')+'</ol><div class="fx-actions">'+
  kit.button('Open '+open[0][1].toLowerCase(),{kind:'primary',attrs:{'data-step':open[0][0],'data-k':'step'}})+kit.button('Skip this step',{kind:'quiet',attrs:{'data-skipstep':open[0][0],'data-k':'skipstep'}})+'</div></section>'
}
function openStep(id){
 if(id==='term')return focusSetting('term')
 S.open({feature:id==='timetable'?'schedule':id==='marks'?'marks':'attendance'})
}

// ---------- Term ----------

const addDay=(key,n)=>P.addDays(key,n)
function daysLeft(term){
 let n=0
 for(let d=today()>term.start?today():term.start,i=0;d<=term.end&&i<800;d=addDay(d,1),i++)if(P.term.dayKind(d).kind==='normal'&&!S.isRest(S.parseDay(d).getDay()))n++
 return n
}
function termField(field,value){
 const t=P.term.current()
 const next={id:t?.id,name:t?.name||state.typed['term:name']||'',start:t?.start||state.typed['term:start']||'',end:t?.end||state.typed['term:end']||'',[field]:value}
 const problem=P.term.problem(next)
 if(!t){
  state.typed['term:'+field]=value
  delete state.errors['term:start'];delete state.errors['term:end']
  if(problem){if(next.start&&next.end&&next.end<=next.start)state.errors['term:'+field]=problem;return schedule()}
  for(const f of ['name','start','end'])delete state.typed['term:'+f]
  P.term.save(next)
  return schedule()
 }
 if(value===t[field])return clear('term:'+field)
 if(problem)return fail('term:'+field,problem,value)
 delete state.errors['term:'+field];delete state.typed['term:'+field]
 P.term.save(next)
}
function holidayField(id,field,value){
 const h=P.term.current()?.holidays.find(x=>x.id===id);if(!h||h[field]===value)return
 const next={...h,[field]:value}
 if(field==='start'&&next.end<value)next.end=value
 if(!next.start||next.end<next.start)return fail('hol:'+id+':'+field,'Choose dates in order',value)
 delete state.errors['hol:'+id+':'+field];delete state.typed['hol:'+id+':'+field]
 P.term.setHoliday(id,next)
}
function addHoliday(){
 const v=f=>state.typed['newhol:'+f]||''
 const fields={name:v('name').trim()||(v('kind')==='exam'?'Exam week':'Holiday'),start:v('start'),end:v('end')||v('start'),kind:v('kind')||'holiday'}
 const result=fields.start&&fields.end>=fields.start&&P.term.setHoliday(null,fields)
 if(!result){state.errors.newhol='Choose dates in order';return draw()}
 delete state.errors.newhol
 for(const f of ['name','start','end','kind'])delete state.typed['newhol:'+f]
 draw()
}
function addFollows(){
 const date=state.typed['newfol:date'],follows=+(state.typed['newfol:day']??1)
 if(!date){state.errors.newfol='Choose a date';return draw()}
 delete state.errors.newfol;delete state.typed['newfol:date']
 P.term.setOverride(date,{follows});draw()
}
async function newTerm(){
 const subjects=live()
 const v=await ui.form({title:'Start a new term',body:'The earlier term stays readable. Tick the subjects to archive.',action:'Start term',fields:[
  {name:'name',label:'Term name',required:true},{name:'start',label:'First day',type:'date',required:true},{name:'end',label:'Last day',type:'date',required:true},
  ...subjects.map(x=>({name:x.id,label:'Archive '+x.code,type:'checkbox'}))],
  validate:x=>P.term.problem(x)})
 if(!v)return
 run('Started '+v.name,()=>{
  P.term.save({name:v.name,start:v.start,end:v.end})
  for(const x of subjects)if(v[x.id])S.subjects.archive(x.id)
  syncTarget()
 })
}
async function removeTerm(id){
 const t=P.term.get(id)
 if(await ui.confirm({title:'Remove '+t.name+'?',body:'Its dates, '+ui.plural(t.holidays.length,'holiday')+' and day changes are removed. Attendance marks and study records stay.',action:'Remove term',danger:true}))P.term.remove(id)
}

// ---------- Backup, restore points and storage ----------

const POINTS=10
/** @type {Promise<any>} */
let chain=Promise.resolve()
const hasData=()=>['study_subjects_v1','todosState_v4','exams_v1','study_sessions_v1','attendanceState_v1','marksState_v1','studypro_v7_srs','scheduleState_v4','quickNotes_v1'].some(k=>localStorage.getItem(k)!==null)
function savePoint(label,daily){
 return chain=chain.then(async()=>{
  const old=await S.device.get('points')||[]
  if(daily&&old.some(p=>p.daily&&localDate(new Date(p.at))===today()))return true
  const next=[{id:S.uid('rp-'),at:Date.now(),label,daily:!!daily,data:studyBackup.payload()},...old].slice(0,POINTS)
  if(await S.device.set('points',next)===null)return false
  state.points=next;schedule()
  return true
 }).catch(()=>false)
}
function save(data,name){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 const link=Object.assign(document.createElement('a'),{href:url,download:name})
 document.body.append(link);link.click();link.remove()
 setTimeout(()=>URL.revokeObjectURL(url),1000)
 state.lastDownload=Date.now()
 S.device.set('lastDownload',state.lastDownload)
}
// A risky action needs a way back first. Without the device store, that is a file.
async function protect(label,name='study-before-change-'){
 const kept=await savePoint(label)
 if(!kept)save(studyBackup.payload(),name+today()+'.json')
 return kept
}
function download(){
 try{save(studyBackup.payload(),'study-app-backup-'+today()+'.json');showToast('Backup downloaded','success')}
 catch(error){showToast('Download failed: '+error.message,'error')}
 schedule()
}

const jsonOf=raw=>{try{return JSON.parse(raw)}catch{return null}}
const size=v=>Array.isArray(v)?v.length:0
/** @type {[string,string,(v: any) => number][]} */
const MEASURES=[['Subjects','study_subjects_v1',size],['Tasks','todosState_v4',v=>size(v.todos)],['Exams','exams_v1',size],['Study sessions','study_sessions_v1',v=>v.filter(x=>!x.removed).length],
 ['Timetable blocks','scheduleState_v4',v=>Object.values(v.slotsByDay||{}).reduce((n,d)=>n+size(d),0)],['Attendance courses','attendanceState_v1',v=>size(v.subjects)],
 ['Marks courses','marksState_v1',v=>(v.semesters||[]).reduce((n,t)=>n+size(t.subjects),0)],['Flashcards','studypro_v7_srs',v=>Object.values(v).reduce((n,d)=>n+Object.keys(d).length,0)],
 ['Notes','quickNotes_v1',size],['Daily reviews','dailyReviews_v1',size]]
function compare(values){
 const now=studyBackup.payload().storage
 const rows=MEASURES.map(([label,key,count])=>{
  const of=raw=>{const v=raw==null?null:jsonOf(raw);return v?count(v):0}
  return[label,of(now[key]),key in values?of(values[key]):null]
 }).filter(([,a,b])=>a||b)
 return rows.length?'<table class="f11-compare"><thead><tr><th scope="col">Records</th><th scope="col">Here now</th><th scope="col">After replace</th></tr></thead><tbody>'+rows.map(([l,a,b])=>'<tr'+(b!==null&&a!==b?' class="changes"':'')+'><th scope="row">'+l+'</th><td>'+a+'</td><td>'+(b===null?'Kept':b)+'</td></tr>').join('')+'</tbody></table>':'<p>Neither side holds study records.</p>'
}
// Writes the values, then reloads so every part of the app reads the same snapshot.
function commit(values,message,point){
 try{studyBackup.apply(values)}
 catch(error){
  ui.sheet({title:'Nothing was changed',kind:'ask',content:'<p>'+esc('The browser refused the write, so your data is as it was. '+error.message)+'</p>',actions:[{label:'Close'}]})
  return false
 }
 sessionStorage.setItem('f11-restored',JSON.stringify({message,point}))
 location.reload()
 return true
}
async function replaceAll(values,message,label){
 const kept=await protect(label,'study-before-restore-')
 commit(values,message,kept?state.points[0].id:null)
}

const identity=(row,key)=>{
 if(key==='study_subjects_v1')return String(row.code).toLowerCase()
 if(key==='scheduleState_v4')return[row.time,row.activity,row.type].join('|')
 if(key==='dailyReviews_v1')return row.date??row.id
 return row?.id??JSON.stringify(row)
}
// Appends rows that are not here yet. Rows that are here stay exactly as they are.
function union(mine=[],theirs=[],key){
 const ids=new Set(mine.map(x=>x?.id).filter(v=>v!=null).map(String)),same=new Set(mine.map(x=>String(identity(x,key))))
 return[...mine,...theirs.filter(x=>!(x?.id!=null&&ids.has(String(x.id)))&&!same.has(String(identity(x,key))))]
}
const unionMap=(mine={},theirs={},join)=>{const out={...mine};for(const[k,v]of Object.entries(theirs||{}))out[k]=k in out?join?join(out[k],v):out[k]:v;return out}
const ROWS=['study_subjects_v1','exams_v1','quickNotes_v1','timerHistory_v1','achievements_v1','dailyReviews_v1','customTemplates_v1','lobdellSessions_v1','sessionRatings_v1','studypro_v7_session_history','studypro_v7_deadlines','study_sessions_v1','study_links_v1','study_recent_v1','study_week_reviews_v1','study_log_checks_v1']
const NESTED={
 todosState_v4:(a,b)=>({...a,todos:union(a.todos,b.todos)}),
 attendanceState_v1:(a,b)=>({...a,subjects:union(a.subjects,b.subjects),...((a.dayLog||b.dayLog)&&{dayLog:unionMap(a.dayLog,b.dayLog)})}),
 marksState_v1:(a,b)=>({...a,semesters:union(a.semesters,b.semesters).map(t=>({...t,subjects:union(t.subjects,b.semesters?.find(x=>String(x.id)===String(t.id))?.subjects)}))}),
 scheduleState_v4:(a,b)=>({...a,slotsByDay:unionMap(a.slotsByDay,b.slotsByDay,(x,y)=>union(x,y,'scheduleState_v4'))}),
 studypro_v7_srs:(a,b)=>unionMap(a,b,(x,y)=>unionMap(x,y)),
 study_term_v1:(a,b)=>({...a,current:a.current??b.current,terms:union(a.terms,b.terms)}),
 study_schedule_dates_v1:(a,b)=>({...a,days:unionMap(a.days,b.days,(x,y)=>({...x,...(y.blocks&&{blocks:union(x.blocks,y.blocks)})}))}),
 study_reviews_v1:(a,b)=>({...a,rows:union(a.rows,b.rows),runs:union(a.runs,b.runs)}),
 study_week_targets_v1:(a,b)=>unionMap(a,b,(x,y)=>unionMap(x,y)),
 distractions_v1:(a,b)=>({...a,log:union(a.log,b.log)}),
 subjectColors_v1:unionMap,subjectGrades_v1:unionMap,
 analyticsState_v4:(a,b)=>{
  const have=new Set((a.dailyHistory||[]).map(d=>d.date))
  return{...a,currentWeekSessions:union(a.currentWeekSessions,b.currentWeekSessions),dailyHistory:[...(a.dailyHistory||[]),...(b.dailyHistory||[]).filter(d=>!have.has(d.date))].sort((x,y)=>x.date<y.date?-1:1)}
 }
}
function addMissing(values){
 const now=studyBackup.payload().storage,out={}
 for(const[key,raw]of Object.entries(values)){
  if(raw==null||!(ROWS.includes(key)||NESTED[key]))continue
  if(now[key]==null){out[key]=raw;continue}
  const mine=jsonOf(now[key]),theirs=jsonOf(raw)
  const next=ROWS.includes(key)?union(mine,theirs,key):NESTED[key](mine,theirs)
  if(JSON.stringify(next)!==JSON.stringify(mine))out[key]=JSON.stringify(next)
 }
 // Day totals on days that were already here grow by the sessions that arrive.
 if(out.study_sessions_v1&&now.analyticsState_v4){
  const had=new Set((jsonOf(now.study_sessions_v1)||[]).map(x=>x.id))
  const base=jsonOf(now.analyticsState_v4),days=new Set((base.dailyHistory||[]).map(d=>d.date))
  const analytics=jsonOf(out.analyticsState_v4??now.analyticsState_v4)
  for(const s of jsonOf(out.study_sessions_v1))if(!had.has(s.id)&&!s.removed&&days.has(S.sessions.day(s)))analytics.dailyHistory.find(d=>d.date===S.sessions.day(s)).hours+=s.durationSec/3600
  out.analyticsState_v4=JSON.stringify(analytics)
 }
 return out
}
function reviewImport(data){
 const values=studyBackup.prepare(data),added=addMissing(values),n=Object.keys(added).length
 const made=new Date(data.exported)
 ui.sheet({title:'Import a backup',kind:'sheet',
  content:'<p>Made '+esc(isNaN(made.getTime())?String(data.exported):made.toLocaleString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}))+'. Version '+esc(data.version)+'.</p>'+compare(values)+
   '<p class="fx-note"><strong>Replace</strong> makes this device match the file, settings included. <strong>Add missing</strong> only adds records that are not here, and changes nothing you have.'+(n?'':' This file has nothing new to add.')+' A restore point is saved first.</p>',
  actions:[{label:'Cancel'},
   {label:'Add missing',run:s=>{if(!n)return showToast('Nothing new to add','info');s.close();replaceAll(added,'Missing records added','Before adding from a backup')}},
   {label:'Replace',primary:true,run:s=>{s.close();replaceAll(values,'Backup imported','Before importing a backup')}}]})
}
function chooseFile(){
 const input=document.createElement('input')
 input.type='file';input.accept='.json,application/json';input.hidden=true;input.id='f11-file'
 document.getElementById('f11-file')?.remove()
 document.body.append(input)
 input.onchange=async()=>{
  const file=input.files[0];input.remove()
  if(!file)return
  try{reviewImport(JSON.parse(await file.text()))}
  catch(error){
   ui.sheet({title:'That file could not be imported',kind:'ask',content:'<p>'+esc(error instanceof SyntaxError?'The file is damaged or is not a backup. It could not be read as JSON.':error.message+'.')+' Nothing was changed.</p>',actions:[{label:'Close'}]})
  }
 }
 input.click()
}
function reviewPoint(id){
 const point=state.points?.find(p=>p.id===id);if(!point)return
 let values
 try{values=studyBackup.prepare(point.data)}catch(error){return showToast('That restore point is damaged: '+error.message,'error')}
 ui.sheet({title:'Restore '+when(point.at)+'?',content:'<p>'+esc(point.label)+'</p>'+compare(values)+'<p class="fx-note">The current state is saved as a restore point first.</p>',
  actions:[{label:'Cancel'},{label:'Restore',primary:true,run:s=>{s.close();replaceAll(values,'Restored '+when(point.at),'Before restoring '+when(point.at))}}]})
}
const when=at=>ui.date(localDate(new Date(at)))+', '+new Date(at).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
async function clearAll(){
 const v=await ui.form({title:'Clear all data?',action:'Clear everything',danger:true,
  body:'This removes every subject, task, exam, record and setting from this device. Devices that sync with it lose the data too. Restore points on this device stay.',
  fields:[{name:'word',label:'Type DELETE to confirm',required:true,validate:x=>x==='DELETE'?'':'Type DELETE in capital letters'},{name:'file',label:'Also download a backup file first',type:'checkbox',value:true}]})
 if(!v)return
 const kept=await savePoint('Before clearing all data')
 try{if(v.file||!kept)save(studyBackup.payload(),'study-before-reset-'+today()+'.json')}
 catch(error){return showToast('The backup could not be made, so nothing was cleared: '+error.message,'error')}
 if(commit(Object.fromEntries(studyKeys.map(k=>[k,null])),'All data cleared',kept?state.points[0].id:null))localStorage.removeItem('study_data_recovery_v1')
}
function space(){
 let used=0
 for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);used+=k.length+(localStorage.getItem(k)?.length||0)}
 return used
}
// One reminder after 14 days without a download. Later hides it for a week.
const backup=S.backup={
 last:()=>state.lastDownload,
 due:()=>hasData()&&!S.links.dismissed('backup')&&!!(state.lastDownload||state.firstSeen)&&Date.now()-(state.lastDownload||state.firstSeen)>14*864e5,
 later:()=>{S.undo.run('Backup reminder snoozed',()=>S.links.dismiss('backup',{until:addDay(today(),6)}));schedule()},
 download
}
async function loadDevice(){
 state.points=await S.device.get('points')||[]
 state.lastDownload=await S.device.get('lastDownload')||0
 state.firstSeen=await S.device.get('firstSeen')||0
 if(!state.firstSeen){state.firstSeen=Date.now();await S.device.set('firstSeen',state.firstSeen)}
 try{state.space=await navigator.storage?.estimate?.()||null;state.persisted=await navigator.storage?.persisted?.()??null}catch{}
 state.deviceReady=true
 if(hasData())await savePoint('Start of the day',true)
 schedule()
}

// ---------- Reset ----------

const RESETS=[
 ['look','Appearance: theme, accent, text size, density, motion, contrast',true],
 ['alerts','Reminders and sounds',true],
 ['work','Timer, schedule and task options',true],
 ['goals','Daily goals and rest days',false],
 ['target','Weekly target (follow the subjects again)',false],
 ['sections','Section order and hidden sections',false]]
function applyReset(v){
 const set=keys=>{for(const k of keys)settings[k]=DEFAULTS[k]}
 run('Settings reset',()=>{
  if(v.look){
   set(['themeMode','accentColor','fontSize','reducedMotion'])
   localStorage.setItem('theme',DEFAULTS.themeMode);localStorage.removeItem('fontSize');localStorage.removeItem('viewMode')
   write('accessibilitySettings_v5',{...read('accessibilitySettings_v5',{}),highContrastMode:false,reduceMotion:false,keyboardNavigationHints:true})
  }
  if(v.alerts){
   set(['notifyBlockStart','notifyBreaks','notifySounds','reminderBefore','autoDailyReview'])
   localStorage.removeItem('timerSound')
   write('smartFeatures_v5',{...read('smartFeatures_v5',{}),adaptiveReminders:true,breakReminders:true})
  }
  if(v.work){
   set(['pomodoroDuration','breakDuration','defaultBuffer','weekStart','autoHideCompleted','showTimeRemaining'])
   delete settings.smartRules;delete settings.todayTiers;delete settings.streakMinMinutes;delete settings.learnPlaces;delete settings.hideCatchUp;delete settings.studyHoursPerCredit
   write('smartFeatures_v5',{...read('smartFeatures_v5',{}),autoHideCompleted:true})
   localStorage.removeItem('hapticsEnabled')
  }
  if(v.goals){settings.dailyGoalByDay={...GOALS};settings.goalPins=[0,1,2,3,4,5,6];settings.restDays=[];settings.dailyGoal=GOALS[new Date().getDay()]}
  if(v.target){settings.weeklyTargetMode=subjectTotal()?'sum':undefined;settings.weeklyGoal=subjectTotal()||56}
  if(v.sections)window.syncLayoutNav?.({order:Object.values(SECTIONS).flat().map(legacyKey),hidden:[]})
  persist()
  applyPrefs();ripple()
  if(v.sections)applyLayoutState()
 },{message:'Settings reset'})
 schedule()
}
async function resetDialog(){
 const v=await ui.form({title:'Reset settings',body:'Choose what returns to its starting value. Subjects, term and records stay.',action:'Reset',
  fields:RESETS.map(([name,label,value])=>({name,label,type:'checkbox',value})),validate:x=>Object.values(x).some(Boolean)?'':'Tick at least one group'})
 if(!v)return
 await protect('Before resetting settings')
 applyReset(v)
}

// ---------- Sections ----------

function navState(){
 const nav=read('v8_nav_prefs',null),layout=read('sectionLayout_v1',null)
 const hidden=new Set(nav?Object.keys(nav.off||{}).filter(k=>nav.off[k]):(layout?.hidden||[]).map(k=>({lobdell:'timer',exam:'exams'})[k]||k))
 return Object.fromEntries(Object.entries(SECTIONS).map(([tab,ids])=>{
  const saved=nav?.order?.[tab]||(layout?.order||[]).map(k=>({lobdell:'timer',exam:'exams'})[k]||k)
  const order=[...new Set([...saved,...ids])].filter(id=>ids.includes(id))
  return[tab,order.map(id=>({id,off:hidden.has(id)}))]
 }))
}
function writeNav(label,next){
 run(label,()=>{
  const all=Object.values(next).flat()
  window.syncLayoutNav?.({order:all.map(x=>legacyKey(x.id)),hidden:all.filter(x=>x.off).map(x=>legacyKey(x.id))})
  applyLayoutState()
 })
}
function showSection(tab,id,on){
 const next=navState()
 if(!on&&next[tab].filter(x=>!x.off).length<2){showToast('Keep at least one section in this tab','warning');return draw()}
 next[tab].find(x=>x.id===id).off=!on
 writeNav(S.featureName(id)+(on?' shown':' hidden'),next)
}
function moveSection(tab,id,index){
 const next=navState(),rows=next[tab],[row]=rows.splice(rows.findIndex(x=>x.id===id),1)
 rows.splice(index,0,row)
 writeNav(S.featureName(id)+' moved',next)
}

// ---------- Page ----------

const row=(key,label,control,{hint='',find='',id='f11-'+key,cls='',hintCls=''}={})=>'<div class="f11-row '+cls+'" data-row="'+key+'" data-find="'+esc((label+' '+find).toLowerCase())+'"><div class="f11-label"><label for="'+id+'">'+esc(label)+'</label>'+(hint?'<small'+(hintCls?' class="'+hintCls+'"':'')+'>'+esc(hint)+'</small>':'')+'</div><div class="f11-control">'+control+error(key)+'</div></div>'
const error=key=>state.errors[key]?'<small class="f11-error" role="alert">'+esc(state.errors[key])+'</small>':''
const toggle=(key,on)=>'<input type="checkbox" role="switch" class="f11-switch" id="f11-'+key+'" data-k="on:'+key+'"'+(on?' checked':'')+'>'
const select=(key,options,value)=>'<select class="fx-input" id="f11-'+key+'" data-k="set:'+key+'">'+options.map(([v,l])=>'<option value="'+esc(v)+'"'+(String(v)===String(value)?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select>'
const number=(key,value,min,max,step,unitText)=>'<span class="f11-number"><input type="number" class="fx-input" id="f11-'+key+'" data-k="num:'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+esc(state.typed['num:'+key]??value)+'">'+(unitText?'<span>'+unitText+'</span>':'')+'</span>'
const seg=(key,items,value,label)=>'<div id="f11-'+key+'" tabindex="-1">'+kit.seg('seg-'+key,items.map(([id,l])=>({id,label:l})),value,label)+'</div>'
const button=(label,act,opts={})=>kit.button(label,{...opts,attrs:{'data-act':act,'data-k':'act:'+act,...opts.attrs}})
const group=(id,title,words,body,actions='')=>'<section class="fx-panel f11-group" id="f11-group-'+id+'" data-group="'+id+'" data-find="'+esc((title+' '+words).toLowerCase())+'"><header><h3 tabindex="-1">'+esc(title)+'</h3><div class="fx-actions">'+actions+'</div></header>'+body+'</section>'

function subjectRow(x,i){
 const k=f=>f+':'+x.id,open=state.expanded.has(x.id)
 const input=(f,label,value,type='text',extra='')=>'<label class="f11-cell '+f+'"><span>'+label+'</span><input class="fx-input" type="'+type+'" data-k="'+k(f)+'" data-col="'+f+'" aria-label="'+esc(x.code+' '+label.toLowerCase())+'"'+extra+' value="'+esc(state.typed[k(f)]??value)+'"></label>'
 const errors=['code','weeklyHours','credits'].map(f=>error(k(f))).join('')
 return'<li class="f11-subject'+(open?' open':'')+'" data-id="'+esc(x.id)+'" data-ref="subject:'+esc(x.id)+'">'+
  '<button type="button" class="f11-handle" data-handle data-k="'+k('handle')+'" aria-label="Move '+esc(x.code)+'. Alt and arrow keys also move it">⠿</button>'+
  '<button type="button" class="f11-dot" data-colour="'+esc(x.id)+'" data-k="'+k('colour')+'" style="--tone:'+esc(x.color)+'" aria-label="Colour for '+esc(x.code)+'"></button>'+
  input('code','Code',x.code,'text',' maxlength="24"')+input('name','Name',x.name||'','text',' placeholder="Course name"')+input('credits','Credits',x.credits??'','number',' min="0" max="30" step="1"')+input('weeklyHours','Hours a week',x.weeklyHours||0,'number',' min="0" max="60" step="0.5"')+
  '<button type="button" class="f11-expand" data-expand="'+esc(x.id)+'" data-k="'+k('expand')+'" aria-expanded="'+open+'" aria-label="More for '+esc(x.code)+'"></button>'+
  '<div class="f11-tools">'+kit.button('',{kind:'quiet',iconName:'arrow-right',small:true,attrs:{'data-page':x.id,'data-k':k('page'),'aria-label':'Open '+x.code}})+kit.button('…',{kind:'quiet',small:true,attrs:{'data-menu':x.id,'data-k':k('menu'),'aria-label':'More actions for '+x.code,'aria-haspopup':'menu'}})+'</div>'+
  (errors?'<div class="f11-rowError">'+errors+'</div>':'')+'</li>'
}
function subjectsHtml(){
 const rows=live(),archived=S.subjects.list({archived:true}).filter(x=>x.archived)
 const total=subjectTotal()
 const load=total?'<div class="f11-load" role="img" aria-label="'+esc('Weekly hours by subject: '+rows.map(x=>x.code+' '+hrs(+x.weeklyHours||0)).join(', '))+'">'+rows.filter(x=>+x.weeklyHours>0).map(x=>'<i style="flex-grow:'+(+x.weeklyHours)+';--tone:'+esc(x.color)+'" title="'+esc(x.code+' · '+hrs(+x.weeklyHours))+'"></i>').join('')+'</div>':''
 const body='<div data-row="subjects" data-find="subjects courses curriculum colour color code name credits hours target rename merge archive remove order '+esc(S.subjects.list({archived:true}).map(x=>x.code+' '+(x.name||'')).join(' ').toLowerCase())+'">'+
  (rows.length?load+'<div class="f11-colHead" aria-hidden="true"><span></span><span></span><span>Code</span><span>Name</span><span>Credits</span><span>Hours</span></div><ul class="f11-subjects">'+rows.map(subjectRow).join('')+'</ul>':'<p class="fx-note">No subjects yet. Add the ones you study this term.</p>')+
  '<div class="f11-addRow"><input class="fx-input" data-k="add:code" data-add="code" aria-label="New subject code" placeholder="New code, such as CSE205" maxlength="24" value="'+esc(state.add.code)+'"><input class="fx-input" type="number" min="0" max="60" step="0.5" data-k="add:hours" data-add="hours" aria-label="New subject hours a week" placeholder="4 h" value="'+esc(state.add.hours)+'">'+button('Add subject','add',{kind:'primary'})+'</div>'+error('add')+
  (state.pasteOpen&&rows.length?'<div class="f11-pasteBox">'+pasteHtml()+'</div>':'')+
  (archived.length?'<details data-key="archived"><summary>Archived ('+archived.length+')</summary><ul class="fx-list">'+archived.map(x=>'<li class="fx-row" data-ref="subject:'+esc(x.id)+'"><span class="f11-dot" style="--tone:'+esc(x.color)+'"></span><span class="grow title">'+esc(x.code+(x.name?' · '+x.name:''))+'</span>'+
   kit.button('Restore',{small:true,attrs:{'data-restore':x.id,'data-k':'restore:'+x.id}})+kit.button('Remove',{kind:'quiet',small:true,attrs:{'data-remove':x.id,'data-k':'remove:'+x.id}})+'</li>').join('')+'</ul></details>':'')+'</div>'
 return group('subjects','Subjects','curriculum courses',body,rows.length?button(state.pasteOpen?'Close paste box':'Paste a list','paste',{small:true}):'')
}
const TODAY_TIERS=['now','due','exam','cards','pace']
const FOCUS_METHODS={lobdell:'30/12/5',pomodoro:'25/0/5',deepwork:'50/0/10',ultradian:'90/0/20',sprint:'15/0/3'}
const todayTiersHint=()=>{
 const on={now:true,due:true,exam:true,cards:true,pace:true,...settings.todayTiers}
 const n=TODAY_TIERS.filter(k=>on[k]).length
 return(n===TODAY_TIERS.length?'All 5 suggestion types on.':n?n+' of 5 suggestion types on.':'Suggestions are off.')+' Choose what Today shows and in what order.'
}
const streakMinHint=()=>{
 const min=+settings.streakMinMinutes||0
 return(min?min+' min a day.':'Uses your daily goal.')+' Choose what counts toward your streak in Today.'
}
const focusMethodText=()=>{
 const raw=settings.focusMethod||FOCUS_METHODS[localStorage.getItem('pomodoroVariant')]||'30/12/5'
 return raw==='open'?'Open-ended':String(raw).includes('/')?String(raw).split('/').filter(x=>+x).join('/'):raw+' min'
}
function openTodayControl(name){
 S.open({feature:'today'})
 setTimeout(()=>{const b=document.querySelector('[data-feature=F01] [data-do="'+name+'"]');if(b instanceof HTMLElement){b.scrollIntoView({block:'center',behavior:studyReduced()?'auto':'smooth'});b.click()}},120)
}
function openTodayTiers(){
 const cmd=S.commands.get('f01-why')
 if(cmd)return cmd.run()
 openTodayControl('why')
}
function openFocusMethod(){
 S.open({feature:'timer'})
 setTimeout(()=>{
  const d=/** @type {HTMLDetailsElement|null} */(document.querySelector('[data-feature=F04] details[data-key="f04-options"]'))
  if(!d)return
  d.open=true
  d.scrollIntoView({block:'center',behavior:studyReduced()?'auto':'smooth'})
  const el=d.querySelector('[data-f04="default"]')
  if(el instanceof HTMLElement)el.focus({preventScroll:true})
 },120)
}
function openLogChecks(){
 S.open({feature:'logs'})
 setTimeout(()=>{
  const d=/** @type {HTMLDetailsElement|null} */(document.querySelector('[data-feature=F10] details[data-key="switches"]'))
  if(!d)return
  d.open=true
  d.scrollIntoView({block:'center',behavior:studyReduced()?'auto':'smooth'})
  const el=d.querySelector('input[data-switch]')
  if(el instanceof HTMLElement)el.focus({preventScroll:true})
 },120)
}
function forgetPlaces(){
 const cmd=S.commands.get('f12-forget')
 if(cmd)return cmd.run()
 const list=read('study_recent_v1',[])
 if(!Array.isArray(list)||!list.length)return
 run('Learned places cleared',()=>write('study_recent_v1',[]))
 schedule()
}
function targetsHtml(){
 const week=T.week(today()),sum=subjectTotal(),own=mode()==='override',start=S.week().from
 const pinned=pins(),map=goals(),now=new Date().getDay()
 const goalTotal=ORDER.reduce((n,d)=>n+(S.isRest(d)?0:+map[d]||0),0)
 const target=row('weeklyTarget','Weekly target',
  (own?number('weeklyGoal',settings.weeklyGoal,1,100,1,'h')+button('Use '+hrs(sum)+' from subjects','usesum',{small:true,attrs:{disabled:!sum}}):'<strong class="f11-big" id="f11-weeklyTarget">'+esc(hrs(sum))+'</strong>'+button('Set a different target','own',{small:true})),
  {hint:own?'Your own number. Subjects add to '+hrs(sum)+'.':'The sum of your subject hours.',find:'weekly goal hours week total',id:own?'f11-weeklyGoal':'f11-weeklyTarget',cls:'focal'})
 const days=row('goals','Daily goals','<div class="f11-days">'+ORDER.map(d=>{const rest=S.isRest(d);return'<div class="f11-day'+(d===now?' today':'')+(rest?' rest':'')+'"><label for="f11-goal-'+d+'">'+WEEKDAYS[d].slice(0,3)+(d===now?'<em> today</em>':'')+'</label>'+
   (rest?'<span class="f11-restLabel">Rest</span>':'<input type="number" class="fx-input" id="f11-goal-'+d+'" data-k="goal:'+d+'" min="0" max="16" step="0.5" aria-label="'+WEEKDAYS[d]+' study hours" value="'+esc(state.typed['goal:'+d]??map[d])+'">')+
   '<button type="button" class="f11-restBtn" data-rest="'+d+'" data-k="rest:'+d+'" aria-pressed="'+rest+'" aria-label="'+WEEKDAYS[d]+' is a rest day">'+(rest?'Study':'Rest')+'</button>'+
   '<small>'+(rest?'':pinned.includes(d)?'Pinned':'Shared')+'</small></div>'}).join('')+'</div>'+
   '<div class="f11-after"><span class="fx-note">'+esc(hrs(goalTotal))+' across the week'+(week.hours&&Math.abs(goalTotal-week.hours)>=.5?', and the weekly target is '+esc(hrs(week.hours)):'')+'.</span>'+button('Split from target','split',{small:true,attrs:{disabled:!week.hours}})+'</div>',
  {hint:'Used by Today, your streak and the Hub study gate.'+(restDays().length?' Hub pages show a normal goal on a rest day.':''),find:'goal daily hours rest day split pin streak hub monday tuesday wednesday thursday friday saturday sunday',id:'f11-goal-'+(S.isRest(now)?ORDER.find(d=>!S.isRest(d))??1:now),cls:'wide'})
 const suggestions=T.suggest(start),adjusted=Object.entries(read('study_week_targets_v1',{})[start]||{})
 const plan=row('weekplan','Week plan',
  '<div class="f11-stack">'+(suggestions.length?suggestions.map(x=>{const code=S.subjects.get(x.subjectId).code;return'<div class="f11-suggest fx-proposed"><p><strong>Suggested: '+esc(code)+' '+esc(hrs(x.from))+' to '+esc(hrs(x.to))+'</strong><small>'+esc(reason(x))+'</small></p><div class="fx-actions">'+
    [['accept','Accept','primary'],['edit','Edit',''],['later','Not now','quiet'],['stop','Stop this rule','quiet']].map(([a,l,kind])=>kit.button(l,{kind,small:true,attrs:{'data-sg':a,'data-key':x.key,'data-k':a+':'+x.key}})).join('')+'</div></div>'}).join(''):'<span class="fx-note">No changes suggested for this week.</span>')+
   adjusted.map(([id,hours])=>{const x=S.subjects.get(id);return x?'<div class="f11-after"><span class="fx-note">'+esc(x.code)+' is '+esc(hrs(hours))+' this week instead of '+esc(hrs(+x.weeklyHours||0))+'.</span>'+kit.button('Restore',{small:true,attrs:{'data-weekclear':id,'data-k':'weekclear:'+id}})+'</div>':''}).join('')+'</div>',
  {find:'suggestion this week accept smart',id:'f11-weekplan',cls:'wide'})
 const rules=row('smart','Smart behaviour','<div class="f11-stack">'+Object.entries(RULES).map(([key,[name,text]])=>{
   const log=(settings.smartLog||[]).filter(r=>r.rule===key).slice(-5).reverse()
   return'<div class="f11-rule"><label class="f11-toggleLine">'+toggle('rule-'+key,smart()[key])+'<span><strong>'+name+'</strong><small>'+text+'</small></span></label>'+
    (log.length?'<ul class="fx-list">'+log.map(r=>'<li class="fx-row"><span class="grow fx-meta">'+esc((S.subjects.get(r.subjectId)?.code||'Removed subject')+' '+hrs(r.from)+' to '+hrs(r.to)+' · '+short(localDate(new Date(r.at))))+'</span>'+(r.undone?kit.badge('Undone'):kit.button('Undo',{small:true,attrs:{'data-rule':r.id,'data-k':'rule:'+r.id}}))+'</li>').join('')+'</ul>':'')+'</div>'}).join('')+'</div>',
  {find:'automatic rule exam gap suggestion',id:'f11-on:rule-examAhead',cls:'wide'})
 const factor=row('studyHoursPerCredit','Hours of study per credit',number('studyHoursPerCredit',settings.studyHoursPerCredit??1.5,.25,5,.25,'h'),{hint:'Used to suggest targets for new subjects. App starting value, not set by LPU.',find:'credit factor suggest'})
 const streakRow=S.replaced.has('F01')?row('streakMin','Streak minimum',button('Open in Today','streakMin',{small:true}),{hint:streakMinHint(),find:'streak minimum minutes rule day counts today',id:'f11-streakMin'}):''
 const tiersRow=S.replaced.has('F01')?row('todayTiers','Today tiers',button('Open in Today','todayTiers',{small:true}),{hint:todayTiersHint(),find:'today tiers order suggestions priority now due exams cards pace why',id:'f11-todayTiers'}):''
 return group('targets','Study targets','goals hours week day streak today tiers',target+days+streakRow+plan+tiersRow+factor+rules)
}
function appearanceHtml(){
 const theme=preferredMode(),accent=settings.accentColor||'blue'
 return group('look','Appearance','theme display comfort accessibility',
  row('theme','Theme',seg('theme',[['dark','Dark'],['light','Light'],['auto','System']],theme,'Theme'),{find:'dark light mode night day system colour scheme'})+
  row('accentColor','Accent colour','<div class="f11-accents" id="f11-accentColor" tabindex="-1" role="group" aria-label="Accent colour">'+ACCENTS.map(([v,l,c])=>'<button type="button" data-accent="'+v+'" data-k="accent:'+v+'" style="--tone:'+c+'" aria-pressed="'+(accent===v)+'" aria-label="'+l+'" title="'+l+'"></button>').join('')+'</div>',{find:'color highlight blue green purple orange pink'})+
  row('fontSize','Text size',seg('fontSize',[['small','Small'],['medium','Medium'],['large','Large']],settings.fontSize||'medium','Text size'),{find:'font bigger smaller readability zoom'})+
  row('viewMode','Density',seg('viewMode',[['normal','Normal'],['compact','Compact']],currentViewMode,'Density'),{find:'view mode compact spacing'})+
  row('motion','Reduce motion',toggle('motion',!!(settings.reducedMotion||accessibilitySettings.reduceMotion)),{find:'animation animations movement'})+
  row('highContrastMode','High contrast',toggle('highContrastMode',accessibilitySettings.highContrastMode),{find:'visibility accessibility'})+
  row('keyboardNavigationHints','Screen reader focus announcements',toggle('keyboardNavigationHints',accessibilitySettings.keyboardNavigationHints),{hint:'Reads the focused control aloud. Takes effect after a reload.',find:'keyboard navigation hints accessibility'}))
}
function alertsHtml(){
 const permission='Notification'in window?Notification.permission:'unsupported'
 const text={granted:'Allowed. Reminders arrive while the app is open.',denied:'Blocked. Change this in the browser’s site settings.',default:'Not allowed yet.',unsupported:'This browser has no notifications.'}[permission]
 return group('alerts','Reminders and sounds','notifications alerts',
  row('permission','Notifications','<span class="f11-actionsLine">'+(permission==='default'?button('Allow','allow',{small:true}):'')+button('Send test','test',{small:true,attrs:{disabled:permission!=='granted'}})+'</span>',{hint:text,find:'permission test notification bell',id:'f11-permission'})+
  row('notifyBlockStart','Block start reminders',toggle('notifyBlockStart',settings.notifyBlockStart),{find:'notification class schedule alert'})+
  row('reminderBefore','Remind before a block',number('reminderBefore',settings.reminderBefore??5,0,30,5,'min'),{hint:'0 means no early reminder.',find:'early notification lead time'})+
  row('notifyBreaks','Break reminders',toggle('notifyBreaks',settings.notifyBreaks),{find:'notification rest'})+
  row('breakReminders','Class warnings',toggle('breakReminders',smartFeatures.breakReminders),{hint:'10 and 5 minutes before a block, and when a class ends.',find:'enhanced notifications'})+
  row('adaptiveReminders','Break nudges while studying',toggle('adaptiveReminders',smartFeatures.adaptiveReminders),{hint:'Fixed at 45, 90 and 120 minutes.',find:'adaptive break reminders smart'})+
  row('autoDailyReview','Daily review reminder',toggle('autoDailyReview',settings.autoDailyReview!==false),{hint:'Asks at 21:00.',find:'evening reflect'})+
  row('notifySounds','Sound effects',toggle('notifySounds',settings.notifySounds),{find:'audio alert'})+
  row('timerSound','Timer sound',select('timerSound',[['beep','Beep'],['chime','Chime'],['bell','Bell'],['none','None']],localStorage.getItem('timerSound')||'beep'),{hint:'Plays when a timer ends.',find:'audio beep chime bell mute'}))
}
// Flashcards keeps its own review settings, so this opens them there.
function reviewSettings(){
 S.open({feature:'srs'})
 setTimeout(()=>{const b=document.querySelector('[data-feature=F08] [data-settings]');if(b instanceof HTMLElement)b.click()},80)
}
function timerHtml(){
 return group('timer','Timer and schedule','focus pomodoro timetable week tasks',
  row('pomodoroDuration','Pomodoro length',number('pomodoroDuration',settings.pomodoroDuration??45,15,60,5,'min'),{hint:'The Lobdell method keeps its own 47 minute cycle.',find:'focus session duration minutes'})+
  row('breakDuration','Break length',number('breakDuration',settings.breakDuration??10,5,30,5,'min'),{find:'duration minutes rest'})+
  row('weekStart','Week starts on',select('weekStart',[['monday','Monday'],['sunday','Sunday'],['saturday','Saturday']],settings.weekStart||'monday'),{find:'first day calendar'})+
  row('defaultBuffer','Empty buffer slots',select('defaultBuffer',[['','Ask every time'],['study','Study time'],['break','Break time'],['hobby','Free time']],settings.defaultBuffer||''),{find:'default buffer choice'})+
  row('autoHideCompleted','Hide past blocks',toggle('autoHideCompleted',settings.autoHideCompleted),{find:'auto hide completed blocks schedule'})+
  row('showTimeRemaining','Show time remaining',toggle('showTimeRemaining',settings.showTimeRemaining!==false),{find:'countdown current block'})+
  row('autoHideCompletedTasks','Collapse finished tasks',toggle('autoHideCompletedTasks',smartFeatures.autoHideCompleted),{hint:'When three or more are done.',find:'auto hide completed todos'})+
  row('haptics','Haptic feedback',toggle('haptics',localStorage.getItem('hapticsEnabled')!=='false'),{hint:'Vibration on phones.',find:'vibrate vibration'})+
  (S.replaced.has('F04')?row('focusMethod','Focus method',button('Open in Timer','focusMethod',{small:true}),{hint:'Now '+focusMethodText()+'. Default session length and timer options.',find:'focus method default length timer lobdell pomodoro deep work ultradian sprint open ended',id:'f11-focusMethod'}):'')+
  (S.replaced.has('F02')?row('planning','Hours the app may suggest study',kit.button('Open in Schedule',{small:true,attrs:{'data-open':'feature:schedule'}}),{find:'planning window planner',id:'f11-planning'}):'')+
  (S.replaced.has('F08')?row('reviews','Flashcard reviews',button('Open in Flashcards','reviews',{small:true}),{hint:'Timing, target recall, new cards a day and run order.',find:'flashcard review settings srs memory classic recall interval deck',id:'f11-reviews'}):'')+
  (S.replaced.has('F10')?row('logChecks','Log checks',button('Open in Logs','logChecks',{small:true}),{hint:'Missed planned blocks, overlapping sessions and unusually long sessions.',find:'log checks record missed overlap long session logs',id:'f11-logChecks'}):'')+
  row('tools','Tools','<span class="f11-actionsLine">'+button('Stopwatch','stopwatch',{small:true})+button('Export calendar','ics',{small:true})+button('Print schedule','print',{small:true})+'</span>',{find:'stopwatch ics calendar print timetable',id:'f11-tools',cls:'wide'}))
}
function termHtml(){
 const t=P.term.current(),others=P.term.all().filter(x=>x.id!==t?.id)
 const field=(f,label,type)=>'<label class="f11-field">'+label+'<input class="fx-input" type="'+type+'" data-k="term:'+f+'" id="f11-term-'+f+'" value="'+esc(state.typed['term:'+f]??t?.[f]??'')+'">'+error('term:'+f)+'</label>'
 let body='<div data-row="term" data-find="term semester dates start end holiday exam week follows"><div class="f11-fields">'+field('name','Term name','text')+field('start','First day','date')+field('end','Last day','date')+'</div>'
 if(!t)body+='<p class="fx-note">Without term dates, classes never stop. The term saves once all three are filled in.</p>'
 else{
  const left=P.term.weeksLeft(),days=daysLeft(t)
  body+='<p class="f11-stats">'+esc(ui.plural(left,'week')+' left · '+ui.plural(days,'study day')+' left')+'</p>'
  const h=(x,f,label,type)=>'<input class="fx-input" type="'+type+'" data-k="hol:'+x.id+':'+f+'" aria-label="'+esc(x.name+' '+label)+'" value="'+esc(state.typed['hol:'+x.id+':'+f]??x[f])+'">'
  const kind=(value,key,label)=>'<select class="fx-input" data-k="'+key+'" aria-label="'+esc(label)+'">'+[['holiday','Holiday'],['exam','Exam week']].map(([v,l])=>'<option value="'+v+'"'+(v===value?' selected':'')+'>'+l+'</option>').join('')+'</select>'
  body+='<h4>Holidays and exam weeks</h4><ul class="f11-holidays">'+t.holidays.map(x=>'<li>'+h(x,'name','name','text')+h(x,'start','from','date')+h(x,'end','to','date')+kind(x.kind,'hol:'+x.id+':kind',x.name+' kind')+kit.button('Remove',{kind:'quiet',small:true,attrs:{'data-unholiday':x.id,'data-k':'unholiday:'+x.id,'aria-label':'Remove '+x.name}})+error('hol:'+x.id+':start')+error('hol:'+x.id+':end')+'</li>').join('')+
   '<li class="new"><input class="fx-input" data-k="newhol:name" aria-label="New holiday name" placeholder="Name" value="'+esc(state.typed['newhol:name']||'')+'"><input class="fx-input" type="date" data-k="newhol:start" aria-label="New holiday from" value="'+esc(state.typed['newhol:start']||'')+'"><input class="fx-input" type="date" data-k="newhol:end" aria-label="New holiday to, optional" value="'+esc(state.typed['newhol:end']||'')+'">'+kind(state.typed['newhol:kind']||'holiday','newhol:kind','New holiday kind')+button('Add','addholiday',{small:true})+'</li></ul>'+error('newhol')
  const dayName=i=>WEEKDAYS[i]
  body+='<h4>Days that follow another day</h4><ul class="f11-holidays">'+t.overrides.filter(o=>o.follows!=null).map(o=>'<li class="follow"><span>'+esc(short(o.date))+' follows '+dayName(o.follows)+'</span>'+kit.button('Remove',{kind:'quiet',small:true,attrs:{'data-unfollow':o.date,'data-k':'unfollow:'+o.date}})+'</li>').join('')+
   t.overrides.filter(o=>o.blockId).map(o=>'<li class="follow"><span>Class is on for '+esc(short(o.date))+'</span>'+kit.button('Remove',{kind:'quiet',small:true,attrs:{'data-unrun':o.date+'~'+o.blockId,'data-k':'unrun:'+o.id}})+'</li>').join('')+
   '<li class="new follow"><input class="fx-input" type="date" data-k="newfol:date" aria-label="Date that follows another day" value="'+esc(state.typed['newfol:date']||'')+'"><span>follows</span><select class="fx-input" data-k="newfol:day" aria-label="Weekday it follows">'+ORDER.map(d=>'<option value="'+d+'"'+(d===+(state.typed['newfol:day']??1)?' selected':'')+'>'+dayName(d)+'</option>').join('')+'</select>'+button('Add','addfollows',{small:true})+'</li></ul>'+error('newfol')
 }
 if(others.length)body+='<details data-key="terms"><summary>Earlier terms ('+others.length+')</summary><ul class="fx-list">'+others.map(x=>'<li class="fx-row"><span class="grow"><span class="title">'+esc(x.name)+'</span><span class="fx-meta">'+esc(short(x.start)+' to '+short(x.end)+' · '+ui.plural(x.holidays.length,'holiday'))+'</span></span>'+
  kit.button('Make current',{small:true,attrs:{'data-useterm':x.id,'data-k':'useterm:'+x.id}})+kit.button('Remove',{kind:'quiet',small:true,attrs:{'data-rmterm':x.id,'data-k':'rmterm:'+x.id}})+'</li>').join('')+'</ul></details>'
 return group('term','Term','semester holidays dates',body+'</div>',t?button('Start new term','newterm',{small:true}):'')
}
function sectionsHtml(){
 const nav=navState()
 return group('sections','Sections','navigation layout order hide show',Object.entries(nav).map(([tab,rows])=>'<div data-row="sections-'+tab+'" data-find="'+esc(('section layout order hide show '+tab+' '+rows.map(x=>S.featureName(x.id)).join(' ')).toLowerCase())+'"><h4>'+(tab==='plan'?'Plan':'Review')+'</h4><ul class="fx-list f11-sections" data-tab="'+tab+'">'+rows.map((x,i)=>'<li class="fx-row" data-id="'+x.id+'"><button type="button" class="f11-handle" data-handle data-k="grip:'+x.id+'" aria-label="Move '+esc(S.featureName(x.id))+'. Alt and arrow keys also move it">⠿</button><label class="grow f11-toggleLine"><input type="checkbox" role="switch" class="f11-switch" data-k="show:'+tab+':'+x.id+'"'+(x.off?'':' checked')+'><span>'+esc(S.featureName(x.id))+'</span></label>'+
  kit.button('↑',{kind:'quiet',small:true,attrs:{'data-up':tab+':'+x.id,'data-k':'up:'+x.id,'aria-label':'Move '+S.featureName(x.id)+' up',disabled:!i}})+kit.button('↓',{kind:'quiet',small:true,attrs:{'data-down':tab+':'+x.id,'data-k':'down:'+x.id,'aria-label':'Move '+S.featureName(x.id)+' down',disabled:i===rows.length-1}})+'</li>').join('')+'</ul></div>').join(''))
}
function dataHtml(){
 const used=space(),limit=5*1024*1024,estimate=state.space,full=used>limit*.8||estimate?.usage>estimate?.quota*.9
 const points=state.points
 const reminder=backup.due()?'<div class="f11-reminder" role="status"><p>'+(state.lastDownload?'Your last backup was downloaded on '+esc(short(localDate(new Date(state.lastDownload))))+'.':'You have not downloaded a backup yet.')+'</p><div class="fx-actions">'+button('Download now','download',{small:true})+button('Later','later',{small:true,kind:'quiet'})+'</div></div>':''
 const body=reminder+
  row('download','Backup file',button('Download backup','download',{kind:'primary'}),{hint:state.lastDownload?'Downloaded '+when(state.lastDownload):'Not downloaded on this device yet.',find:'export save backup json file',id:'f11-download'})+
  row('import','Import a backup',button('Choose file','import'),{hint:'You see what changes before anything is written.',find:'restore load upload json',id:'f11-import'})+
  row('points','Restore points',points===null||!state.deviceReady?'<span class="fx-note">Updating</span>':points.length?'<details data-key="points"><summary>'+ui.plural(points.length,'restore point')+'</summary><ul class="fx-list">'+points.map(p=>'<li class="fx-row"><span class="grow"><span class="title">'+esc(when(p.at))+'</span><span class="fx-meta">'+esc(p.label)+'</span></span>'+kit.button('Restore',{small:true,attrs:{'data-point':p.id,'data-k':'point:'+p.id}})+'</li>').join('')+'</ul></details>':'<span class="fx-note">None yet. If this browser blocks device storage, risky actions download a file first.</span>',
   {hint:'On this device only. Saved daily and before import, reset, merge and clear. The last 10 stay.',find:'history undo recover version',id:'f11-points',cls:'wide'})+
  (estimate?.quota?row('storage','Storage',state.persisted===false?button('Ask to keep it','persist',{small:true}):'',{hint:Math.max(1,Math.round(used/1024))+' KB of about 5 MB used by this site'+(full?'. Space is low, so download a backup.':'.')+(state.persisted===true?' The browser will keep it.':state.persisted===false?' The browser may clear it when the device is short of space.':''),hintCls:full?'f11-warnHint':'',find:'space quota full persistent',id:'f11-storage',cls:state.persisted===false?'':'wide'}):'')+
  row('sync','Syncing','',{hint:'If two devices are offline, both keep the rows they create. Other edits follow the last save.',find:'sync devices offline conflict',id:'f11-sync',cls:'wide'})+
  (S.replaced.has('F12')?(()=>{const recent=read('study_recent_v1',[]),n=Array.isArray(recent)?recent.length:0;return row('learnPlaces','Learned places','<span class="f11-actionsLine">'+(n?button('Forget all','forgetPlaces',{small:true,kind:'quiet'}):'')+toggle('learnPlaces',settings.learnPlaces!==false)+'</span>',{hint:n?ui.plural(n,'recent place')+' learned for search ranking. Turn off to stop reordering.':'No recent places learned yet. Turn off to stop reordering search results.',find:'learned places recent search ranking forget clear history'})})():'')+
  row('report','Weekly report',button('Open report','report',{small:true}),{find:'summary progress',id:'f11-report'})+
  row('reset','Reset settings',button('Reset settings','reset'),{hint:'Choose which groups. Subjects, term and records stay.',find:'default restore factory',id:'f11-reset'})+
  row('clear','Clear all data',button('Clear all data','clear',{kind:'danger'}),{hint:'Removes everything from this device and from devices that sync with it.',find:'delete erase wipe reset everything',id:'f11-clear'})
 return group('data','Backup and data','export import restore storage reset clear',body)
}
const GROUPS=[['subjects','Subjects'],['targets','Study targets'],['look','Appearance'],['alerts','Reminders and sounds'],['timer','Timer and schedule'],['term','Term'],['data','Backup and data'],['sections','Sections']]

function draw(){
 if(!host)return
 const search='<div class="f11-search">'+icon('search')+'<input type="search" class="fx-input" data-k="search" aria-label="Find a setting" placeholder="Find a setting" autocomplete="off" value="'+esc(state.query)+'"><small role="status"></small></div>'
 kit.draw(host,kit.head('Settings',{sub:'Changes save as you make them.',actionsHtml:button('Keyboard shortcuts','shortcuts',{kind:'quiet',small:true})})+search+
  '<div class="f11-layout"><nav class="f11-index" aria-label="Settings groups">'+GROUPS.map(([id,l])=>'<button type="button" data-go="'+id+'" data-k="go:'+id+'">'+l+'</button>').join('')+'</nav><div class="f11-main">'+
  cardHtml()+(backup.due()?'<p class="f11-nudge">'+kit.button('Backup reminder: see Backup and data',{kind:'quiet flush',small:true,attrs:{'data-go':'data','data-k':'nudge'}})+'</p>':'')+
  subjectsHtml()+targetsHtml()+appearanceHtml()+alertsHtml()+timerHtml()+termHtml()+dataHtml()+sectionsHtml()+
  '<p class="f11-none" hidden>No setting matches. Try “goal”, “backup” or “dark”.</p><i class="f11-end" aria-hidden="true"></i></div></div>')
 watchIndex()
 for(const el of host.querySelectorAll('.f11-subjects'))ui.reorder(el,{onMove:reorder})
 for(const el of host.querySelectorAll('.f11-sections'))ui.reorder(el,{onMove:(id,index)=>moveSection(el.dataset.tab,id,index)})
 filter()
 if(state.focus){
  const next=host.querySelector('[data-k="'+CSS.escape(state.focus)+'"]');state.focus=null
  next?.focus()
 }
}
// The index marks the group in view. A group picked in the index stays marked until the reader scrolls on.
let bandWatch=null,endWatch=null,atEnd=false,wanted=null
function markIndex(){
 const groups=[...host.querySelectorAll('.f11-group:not([hidden])')]
 if(!groups.length)return
 // A group counts as current once its top passes the reading line, 30% down the window.
 const line=innerHeight*.3
 const shows=g=>{const r=g.getBoundingClientRect();return r.top<innerHeight&&r.bottom>80}
 let cur=groups.findLast(g=>g.getBoundingClientRect().top<=line)||groups[0]
 if(atEnd&&shows(groups.at(-1)))cur=groups.at(-1)
 const pick=wanted&&host.querySelector('#f11-group-'+CSS.escape(wanted))
 if(pick&&!pick.hidden&&shows(pick))cur=pick
 const id=cur.id.replace('f11-group-','')
 const index=host.querySelector('.f11-index')
 for(const b of host.querySelectorAll('.f11-index button'))b.dataset.go===id?b.setAttribute('aria-current','location'):b.removeAttribute('aria-current')
 // On narrow screens the index is a row that scrolls sideways. The marked group is kept in that row's view without moving the page.
 const now=index?.querySelector('[aria-current]')
 if(now&&index.scrollWidth>index.clientWidth){
  const left=now.offsetLeft-index.offsetLeft,right=left+now.offsetWidth
  if(left<index.scrollLeft||right>index.scrollLeft+index.clientWidth)index.scrollTo({left:Math.max(0,left-12),behavior:studyReduced()?'auto':'smooth'})
 }
}
function watchIndex(){
 bandWatch?.disconnect();endWatch?.disconnect()
 if(!('IntersectionObserver' in window))return
 bandWatch=new IntersectionObserver(markIndex,{rootMargin:'0px 0px -70% 0px'})
 endWatch=new IntersectionObserver(([e])=>{atEnd=e.isIntersecting;markIndex()})
 for(const g of host.querySelectorAll('.f11-group'))bandWatch.observe(g)
 const end=host.querySelector('.f11-end');if(end)endWatch.observe(end)
 markIndex()
}
for(const type of ['wheel','touchmove'])addEventListener(type,()=>{wanted=null},{passive:true})
addEventListener('keydown',e=>{if(/^(Arrow|Page|Home|End| )/.test(e.key))wanted=null})
// A redraw waits for a press to finish, so the button under the pointer stays in place.
let pressed=false,waiting=false,timer=0
const visible=()=>document.body.dataset.activeSub==='settings'
function schedule(){
 refreshPage()
 if(!visible())return
 if(pressed){waiting=true;return}
 clearTimeout(timer);timer=setTimeout(draw)
}
addEventListener('pointerdown',()=>{pressed=true},true)
for(const type of ['pointerup','pointercancel'])addEventListener(type,()=>{pressed=false;if(waiting){waiting=false;setTimeout(schedule)}},true)
const clear=key=>{if(state.errors[key]||key in state.typed){delete state.errors[key];delete state.typed[key];schedule()}}
const fail=(key,problem,value)=>{state.errors[key]=problem;state.typed[key]=value;schedule()}

// ---------- Search ----------

const ALIASES={color:'colour',colors:'colour',sound:'sound audio',password:'',notifications:'notification'}
function filter(){
 const words=state.query.trim().toLowerCase().split(/\s+/).filter(Boolean).map(w=>ALIASES[w]||w)
 const hit=el=>words.every(w=>(el.dataset.find||'').includes(w))
 let count=0
 for(const section of host.querySelectorAll('.f11-group')){
  const title=section.querySelector('h3').textContent.toLowerCase(),all=words.every(w=>title.includes(w))
  let any=false
  for(const el of section.querySelectorAll('[data-row]')){
   const match=all||hit(el)
   el.hidden=!!words.length&&!match
   el.classList.toggle('f11-found',!!words.length&&match&&!all)
   any||=match
  }
  section.hidden=!!words.length&&!any
  if(any)count++
 }
 for(const el of host.querySelectorAll('.f11-setup,.f11-nudge,.f11-index'))el.classList.toggle('f11-off',!!words.length)
 const none=host.querySelector('.f11-none');if(none)none.hidden=!words.length||count>0
 const status=host.querySelector('.f11-search small');if(status)status.textContent=words.length?count?ui.plural(count,'group'):'No match':''
}
function focusSetting(key){
 if(!visible())jump('settings')
 state.query=''
 draw()
 const el=host.querySelector('[data-row="'+CSS.escape(key)+'"]')||host.querySelector('#f11-group-'+CSS.escape(key))
 if(!el)return
 el.scrollIntoView({block:'center',behavior:studyReduced()?'auto':'smooth'})
 const control=el.querySelector('.f11-control :is(input,select,button),[data-k]:is(input,select),.fx-seg button[aria-pressed=true],[data-k]')
 control?.focus({preventScroll:true})
 studyPulse(el)
}

// ---------- Events ----------

const RANGE={weeklyGoal:[1,100],reminderBefore:[0,30],pomodoroDuration:[15,60],breakDuration:[5,30],studyHoursPerCredit:[.25,5]}
const LABEL={weeklyGoal:'Weekly target',reminderBefore:'Early reminder',pomodoroDuration:'Pomodoro length',breakDuration:'Break length',studyHoursPerCredit:'Hours per credit',weekStart:'Week start',defaultBuffer:'Buffer choice',notifyBlockStart:'Block start reminders',notifyBreaks:'Break reminders',notifySounds:'Sound effects',autoHideCompleted:'Hide past blocks',showTimeRemaining:'Time remaining',autoDailyReview:'Daily review reminder'}
const bounded=(el,min,max)=>el.value!==''&&Number.isFinite(+el.value)&&+el.value>=min&&+el.value<=max
function change(el){
 const[type,...rest]=el.dataset.k.split(':'),key=rest.join(':')
 if(type==='on'){
  const on=el.checked
  if(key==='motion')return motion(on)
  if(key==='highContrastMode'||key==='keyboardNavigationHints')return access(key,on,(key==='highContrastMode'?'High contrast ':'Focus announcements ')+(on?'on':'off'))
  if(key==='adaptiveReminders'||key==='breakReminders')return feature(key,on,(key==='adaptiveReminders'?'Break nudges ':'Class warnings ')+(on?'on':'off'))
  if(key==='autoHideCompletedTasks')return feature('autoHideCompleted',on,'Collapse finished tasks '+(on?'on':'off'))
  if(key==='haptics')return run('Haptic feedback '+(on?'on':'off'),()=>{hapticsEnabled=on;localStorage.setItem('hapticsEnabled',String(on))})
  if(key==='learnPlaces')return put('learnPlaces',on,'Learned places '+(on?'on':'off'))
  if(key.startsWith('rule-'))return put('smartRules',{...smart(),[key.slice(5)]:on},RULES[key.slice(5)][0]+(on?' on':' off'))
  return put(key,on,LABEL[key]+(on?' on':' off'))
 }
 if(type==='set')return key==='timerSound'?sound(el.value):put(key,el.value,LABEL[key]+' changed')
 if(type==='num'){
  const[min,max]=RANGE[key]
  if(!bounded(el,min,max))return fail(key,'Use a number from '+min+' to '+max,el.value)
  delete state.errors[key];delete state.typed['num:'+key]
  if(key==='weeklyGoal')return +el.value===+settings.weeklyGoal?undefined:useOwn(+el.value)
  if(+el.value===(settings[key]??(key==='studyHoursPerCredit'?1.5:DEFAULTS[key])))return schedule()
  return put(key,+el.value,LABEL[key]+' changed')
 }
 if(type==='goal'){
  if(!bounded(el,0,16))return fail('goals','Use a number from 0 to 16',el.value)
  delete state.errors.goals
  if(+el.value===0)return setRest(+key,true)
  if(+el.value!==+goals()[key])setGoal(+key,+el.value)
  return
 }
 if(type==='code')return rename(key,el.value)
 if(type==='name'||type==='credits'||type==='weeklyHours'){
  const x=S.subjects.get(key),value=el.value.trim(),k=type+':'+key
  if(!x)return
  if(type!=='name'){
   const max=type==='credits'?30:60
   if(value!==''&&!bounded(el,0,max))return fail(k,'Use a number from 0 to '+max,value)
  }
  delete state.errors[k];delete state.typed[k]
  const next=type==='name'?value||undefined:value===''?(type==='credits'?null:0):+value
  if((x[type]??(type==='weeklyHours'?0:type==='credits'?null:undefined))===next)return
  return run(x.code+' updated',()=>{S.subjects.update(key,{[type]:next,...(type==='weeklyHours'&&{targetSource:'student'})});syncTarget()})
 }
 if(type==='term')return termField(key,el.value)
 if(type==='hol'){const[id,f]=key.split(':');return holidayField(id,f,el.value.trim())}
 if(type==='newhol'||type==='newfol'){state.typed[el.dataset.k]=el.value;return}
 if(type==='show'){const[tab,id]=key.split(':');return showSection(tab,id,el.checked)}
 if(type==='factor'){
  if(bounded(el,.25,5))put('studyHoursPerCredit',+el.value,'Hours per credit changed')
  return refreshDraft()
 }
 if(type==='draft'){
  if(key==='split'){state.hold.split=el.checked;return}
  const at=key.lastIndexOf(':'),id=key.slice(0,at),f=key.slice(at+1)
  const value=f==='use'?el.checked:f==='credits'||f==='hours'?(el.value===''?null:+el.value):el.value
  state.hold[id]={...state.hold[id],[f]:value}
  return refreshDraft()
 }
}
const refreshDraft=()=>{setTimeout(paintDraft)}
const ACTIONS={
 reviews:reviewSettings,
 streakMin:()=>openTodayControl('streak'),
 todayTiers:openTodayTiers,
 focusMethod:openFocusMethod,
 logChecks:openLogChecks,
 forgetPlaces,
 review,
 shortcuts:()=>toggleShortcutsHelp(),
 setup:setUp,
 onebyone:()=>{const el=host.querySelector('[data-k="add:code"]');el.scrollIntoView({block:'center'});el.focus({preventScroll:true})},
 skipsetup:()=>put('setup',{...settings.setup,skipped:true},'Setup skipped'),
 add:addSubjectRow,
 paste:()=>{state.pasteOpen=!state.pasteOpen;state.focus=state.pasteOpen?'paste':'act:paste';draw()},
 usesum:useSum,
 own:()=>{useOwn(subjectTotal()||+settings.weeklyGoal||20);state.focus='num:weeklyGoal';draw()},
 split,
 allow:()=>{requestNotificationPermission();setTimeout(schedule,600)},
 test:()=>sendTestNotification(),
 stopwatch:()=>showStopwatch(),ics:()=>downloadICS(),print:()=>printSchedule(),report:()=>generateWeeklyReport(),
 addholiday:addHoliday,addfollows:addFollows,newterm:newTerm,
 download,import:chooseFile,later:()=>backup.later(),
 persist:()=>navigator.storage.persist().then(ok=>{state.persisted=ok;showToast(ok?'The browser will keep your data':'The browser declined. Keep a downloaded backup.',ok?'success':'info');schedule()}),
 reset:resetDialog,clear:clearAll
}
function click(b){
 const d=b.dataset
 if(d.act)return ACTIONS[d.act]?.()
 if(d.go){wanted=d.go;markIndex();const el=host.querySelector('#f11-group-'+d.go);el.scrollIntoView({block:'start',behavior:studyReduced()?'auto':'smooth'});el.querySelector('h3').focus({preventScroll:true});return}
 if(d.colour)return colourMenu(b,d.colour)
 if(d.draftcolour){
  const key=d.draftcolour
  return ui.popover(b,(el,close)=>{el.classList.add('f11-swatches');for(const[value,name]of COLOURS){const s=document.createElement('button');s.type='button';s.title=name;s.setAttribute('aria-label',name);s.style.setProperty('--tone',value);s.onclick=()=>{close(false);state.hold[key]={...state.hold[key],color:value};refreshDraft()};el.append(s)}},{label:'Colour'})
 }
 if(d.page)return openPage(d.page)
 if(d.menu){
  const id=d.menu,x=S.subjects.get(id),rows=live(),i=rows.findIndex(r=>r.id===id)
  return ui.menu(b,[{label:'Open subject page',run:()=>openPage(id)},{label:'Move up',disabled:!i,run:()=>reorder(id,i-1)},{label:'Move down',disabled:i===rows.length-1,run:()=>reorder(id,i+1)},{label:'Archive',run:()=>archive(id)},S.subjects.list({archived:true}).length>1&&{label:'Merge into…',run:()=>merge(id)},{label:'Remove…',danger:true,run:()=>remove(id)}],x.code+' actions')
 }
 if(d.expand){state.expanded.has(d.expand)?state.expanded.delete(d.expand):state.expanded.add(d.expand);return draw()}
 if(d.restore)return restore(d.restore)
 if(d.remove)return remove(d.remove)
 if(d.unit){state.hold.number=d.unit;return refreshDraft()}
 if(d.same){const[key,yes]=d.same.split('|');state.hold[key]={...state.hold[key],same:yes==='1'};return refreshDraft()}
 if(d.step)return openStep(d.step)
 if(d.skipstep)return put('setup',{...settings.setup,skippedSteps:[...(settings.setup?.skippedSteps||[]),d.skipstep]},'Step skipped')
 if(d.rest!=null)return setRest(+d.rest,!S.isRest(+d.rest))
 if(d.sg){
  const start=S.week().from,x=T.suggest(start).find(s=>s.key===d.key);if(!x)return draw()
  if(d.sg==='accept')return accept(x,start)
  if(d.sg==='later'){S.undo.run('Suggestion hidden for today',()=>S.links.dismiss(x.key,{until:today()}));return draw()}
  if(d.sg==='stop')return put('smartRules',{...smart(),[x.rule==='exam'?'examAhead':'steadyGap']:false},RULES[x.rule==='exam'?'examAhead':'steadyGap'][0]+' off')
  return ui.popover(b,(el,close)=>{
   const input=Object.assign(document.createElement('input'),{type:'number',min:'0',max:'60',step:'.5',value:x.to,className:'fx-input'})
   input.setAttribute('aria-label','Hours to accept')
   const go=document.createElement('button');go.type='button';go.className='fx-btn primary';go.textContent='Accept'
   const done=()=>{if(input.value===''||+input.value<0||+input.value>60)return;close(false);accept(x,start,+input.value)}
   go.onclick=done;input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();done()}}
   el.append(input,go)
  },{label:'Change the suggested hours'})
 }
 if(d.weekclear)return T.clearWeek(S.week().from,d.weekclear)
 if(d.rule)return undoRule(d.rule)
 if(d.accent)return put('accentColor',d.accent,'Accent colour changed')
 for(const name of ['theme','fontSize','viewMode']){
  const value=b.getAttribute('data-seg-'+name.toLowerCase());if(value===null)continue
  if(name==='theme')return theme(value)
  if(name==='fontSize')return textSize(value)
  return run('Density changed',()=>{currentViewMode=value;localStorage.setItem('viewMode',value);document.body.classList.toggle('compact-mode',value==='compact')})
 }
 if(d.unholiday)return P.term.setHoliday(d.unholiday,null)
 if(d.unfollow)return P.term.setOverride(d.unfollow,{})
 if(d.unrun){const[date,blockId]=d.unrun.split('~');return P.term.setOverride(date,{blockId})}
 if(d.useterm)return P.term.use(d.useterm)
 if(d.rmterm)return removeTerm(d.rmterm)
 if(d.point)return reviewPoint(d.point)
 if(d.up||d.down){
  const[tab,id]=(d.up||d.down).split(':'),i=navState()[tab].findIndex(x=>x.id===id)
  return moveSection(tab,id,i+(d.up?-1:1))
 }
}
kit.on(host,'click','button',b=>click(b))
kit.on(host,'change','[data-k]',el=>{if(el.dataset.k!=='search'&&el.dataset.k!=='paste'&&!el.dataset.add)change(el)})
kit.on(host,'input','[data-k]',el=>{
 if(el.dataset.k==='search'){state.query=el.value;return filter()}
 if(el.dataset.k==='paste'){
  state.paste=el.value
  paintDraft()
  return
 }
 if(el.dataset.add){state.add[el.dataset.add]=el.value;return}
 if(/^new(hol|fol):/.test(el.dataset.k))state.typed[el.dataset.k]=el.value
})
// A number is selected on focus, so typing replaces it.
kit.on(host,'focus','input[type=number]',el=>el.select())
host.addEventListener('focusin',e=>{if(e.target.matches?.('input[type=number]'))e.target.select()})
kit.on(host,'keydown','input',(el,e)=>{
 if(el.dataset.k==='search'){
  if(e.key==='Escape'){e.preventDefault();state.query='';el.value='';filter()}
  if(e.key==='Enter'){
   e.preventDefault()
   const target=host.querySelector('.f11-group:not([hidden]) .f11-found,.f11-group:not([hidden]) [data-row]:not([hidden])')
   target?.querySelector('.f11-control :is(input,select,button),input,select,button')?.focus()
  }
  return
 }
 if(e.key!=='Enter'||el.type==='checkbox')return
 e.preventDefault()
 if(el.dataset.add)return addSubjectRow()
 const col=el.dataset.col
 if(col){
  // Enter moves to the same field in the next row.
  const row=el.closest('[data-id]'),next=row.nextElementSibling?.querySelector('[data-col="'+col+'"]')
  if(col==='code'&&el.value.trim()!==S.subjects.get(row.dataset.id)?.code)return change(el)
  if(next){next.focus();if(next.type!=='number')next.select()}
  else{el.blur();host.querySelector('[data-k="'+CSS.escape(el.dataset.k)+'"]')?.focus()}
  return
 }
 if(el.dataset.k.startsWith('newhol:'))return addHoliday()
 if(el.dataset.k.startsWith('newfol:'))return addFollows()
 change(el)
})
S.keys.register({key:'/',scope:'settings',label:'Find a setting',run:()=>host.querySelector('[data-k=search]')?.focus()})

// ---------- Today's goal popover ----------

function goalPopover(anchor){
 const target=anchor instanceof HTMLElement&&anchor!==document.body?anchor:document.querySelector('[onclick="editDeskGoal()"]')||document.body
 const now=new Date().getDay()
 ui.popover(target,(el,close)=>{
  el.classList.add('f11-goalPop')
  el.innerHTML='<p>Daily goal in hours</p>'+ORDER.map(d=>'<label class="'+(d===now?'today':'')+'"><span>'+WEEKDAYS[d].slice(0,3)+'</span><input type="number" class="fx-input" data-day="'+d+'" min="0" max="16" step="0.5" value="'+(S.isRest(d)?0:goals()[d])+'"'+(d===now?' autofocus':'')+'></label>').join('')+'<small>0 makes a rest day. Hub pages show a normal goal then.</small>'
  const commit=input=>{
   const d=+input.dataset.day,value=+input.value
   if(input.value===''||value<0||value>16){input.setAttribute('aria-invalid','true');return false}
   if(value===0){if(!S.isRest(d)){close();setRest(d,true)}}
   else if(S.isRest(d)||value!==+goals()[d])setGoal(d,value)
   return true
  }
  el.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input')){e.preventDefault();if(commit(e.target))close()}})
  el.addEventListener('change',e=>commit(e.target))
  el.addEventListener('focusin',e=>e.target.select?.())
  requestAnimationFrame(()=>el.querySelector('[autofocus]')?.select())
 },{label:'Daily goals'})
}

// ---------- Older names ----------

window.updateSettingsUI=()=>{syncLegacy();schedule()}
window.saveSettings=()=>{persist();ripple();schedule()}
window.resetSettings=resetDialog
window.studyImportData=window.importData=chooseFile
window.studyClearAllData=window.clearAllData=clearAll
window.studyExportData=download
window.applyTheme=()=>applyVisual()
window.toggleReduceMotion=enabled=>motion(!!enabled)
window.toggleSmartFeature=(key,enabled)=>feature(key,!!enabled,'Setting changed')
window.renderSectionLayoutManager=()=>schedule()
window.renderSubjectsEditor=()=>schedule()
window.openSubjects=()=>{jump('settings');draw();const el=host.querySelector('[data-k="add:code"]');el?.scrollIntoView({block:'center'});el?.focus({preventScroll:true})}
window.subjectDraftStart=()=>{}
window.subjectDraftEdit=(i,field,value)=>{const x=live()[i];if(x)S.subjects.update(x.id,{[field]:field==='weeklyHours'?+value||0:value})}
window.subjectDraftAdd=()=>openSubjects()
window.subjectDraftRemove=i=>{const x=live()[i];if(x)remove(x.id)}
window.toggleSubjectPaste=()=>{jump('settings');state.pasteOpen=!state.pasteOpen;draw();host.querySelector('[data-k=paste]')?.focus()}
window.applySubjectPaste=()=>{state.paste=document.getElementById('subjectPasteText')?.value||state.paste;state.pasteOpen=true;jump('settings');draw()}
window.saveSubjects=()=>{}
window.showSubjectColorPicker=code=>{const x=S.subjects.byCode(code);if(!x)return;jump('settings');draw();const el=host.querySelector('[data-colour="'+CSS.escape(x.id)+'"]');el?.scrollIntoView({block:'center'});if(el)colourMenu(el,x.id)}
window.setSubjectColor=(code,color)=>{const x=S.subjects.byCode(code);if(x)S.subjects.update(x.id,{color})}
window.editDeskGoal=()=>goalPopover(document.activeElement)

// The first-run card for other pages.
S.setup={
 needed:()=>!live().length&&!settings.setup?.skipped,
 open:()=>focusSetting(live().length?'next':'setup'),
 goal:goalPopover
}

// ---------- Commands ----------

const FIND=[['subjects','Subjects','courses add rename merge colour'],['weeklyTarget','Weekly target','goal hours week'],['goals','Daily goals','rest day study hours'],['theme','Theme','dark light system mode'],['accentColor','Accent colour','color highlight'],['fontSize','Text size','font'],['viewMode','Density','compact view'],['motion','Reduce motion','animations'],['highContrastMode','High contrast','accessibility'],
 ['permission','Notifications','permission test'],['notifyBlockStart','Block start reminders','notification'],['reminderBefore','Remind before a block','early'],['notifyBreaks','Break reminders','notification'],['autoDailyReview','Daily review reminder','evening'],['timerSound','Timer sound','audio beep chime'],['notifySounds','Sound effects','audio'],['pomodoroDuration','Pomodoro length','focus duration'],['breakDuration','Break length','duration'],['weekStart','Week starts on','first day'],['defaultBuffer','Empty buffer slots','buffer'],['autoHideCompleted','Hide past blocks','completed'],['showTimeRemaining','Show time remaining','countdown'],['haptics','Haptic feedback','vibration'],
 ['term','Term dates and holidays','semester exam week'],['download','Download backup','export'],['import','Import a backup','restore'],['points','Restore points','recover'],['reset','Reset settings','default'],['clear','Clear all data','delete erase'],['sections-plan','Section order','hide show navigation layout']]
if(S.replaced.has('F01'))FIND.push(['streakMin','Streak minimum','streak minimum minutes rule day counts today'],['todayTiers','Today tiers','today tiers order suggestions priority'])
if(S.replaced.has('F04'))FIND.push(['focusMethod','Focus method','focus method default length timer lobdell pomodoro'])
if(S.replaced.has('F08'))FIND.push(['reviews','Flashcard reviews','srs recall timing new cards'])
if(S.replaced.has('F10'))FIND.push(['logChecks','Log checks','record checks missed overlap long session'])
if(S.replaced.has('F12'))FIND.push(['learnPlaces','Learned places','recent places search ranking forget'])
for(const[key,title,words]of FIND){
 commandPaletteCommands.push({id:'f11-'+key,icon:'⚙',title:'Setting: '+title,desc:words,group:'Settings',run:()=>setTimeout(()=>focusSetting(key))})
 S.commands.register({id:'setting-'+key,title,words:'setting '+words,preview:()=>'Open in Settings',run:()=>focusSetting(key)})
}

// ---------- Start ----------

state.hadSubjects=!!read('study_subjects_v1',[]).length
S.on(['study_subjects_v1'],()=>{syncTarget();schedule()})
S.on(['settings_v4','study_term_v1','study_week_targets_v1','study_recent_v1','sectionLayout_v1','v8_nav_prefs','smartFeatures_v5','accessibilitySettings_v5','hapticsEnabled','timerSound','theme','viewMode','fontSize','study_links_v1','study_sessions_v1','exams_v1','todosState_v4','attendanceState_v1','marksState_v1','scheduleState_v4','studypro_v7_srs','quickNotes_v1'],schedule)
S.onRefresh(['settings_v4','smartFeatures_v5','accessibilitySettings_v5','hapticsEnabled','timerSound','theme','viewMode','fontSize','sectionLayout_v1'],keys=>{
 if(keys.includes('sectionLayout_v1')){const layout=read('sectionLayout_v1',null);S.quietly(()=>{window.syncLayoutNav?.(layout||{order:[],hidden:[]});applyLayoutState()})}
 // Undo can take a key away, so memory is rebuilt from storage and not merged.
 const saved=keys.includes('settings_v4')&&read('settings_v4',null)
 if(saved)settings={...structuredClone(settingDefaults),dailyGoalByDay:settings.dailyGoalByDay,...saved}
 applyPrefs()
 S.quietly(()=>{hideCompleted=!!settings.autoHideCompleted;try{renderSchedule();renderTodos();initializeNotifications()}catch{}})
 schedule()
})
document.addEventListener('studyview',e=>{
 if(/** @type {CustomEvent} */(e).detail!=='settings'){closePage();return}
 state.query='';draw()
})
// Stored settings are in memory only once the page has loaded.
addEventListener('load',()=>{syncTarget();applyPrefs();loadDevice()})
S.tick(()=>{if(state.deviceReady&&hasData())savePoint('Start of the day',true)})
const after=jsonOf(sessionStorage.getItem('f11-restored'))
if(after){
 sessionStorage.removeItem('f11-restored')
 addEventListener('load',()=>setTimeout(()=>showToast(after.message,'success',after.point?{label:'Undo',fn:async()=>{
  const point=(await S.device.get('points')||[]).find(p=>p.id===after.point)
  if(point)replaceAll(studyBackup.prepare(point.data),'Undone · '+after.message,'Before undoing: '+after.message)
 }}:undefined),600))
}
draw()
})()
