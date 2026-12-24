// F11. Settings, subjects, term, targets and data safety. Every setting saves as it changes.
;(()=>{
const S=Study,ui=S.ui,kit=S.kit,esc=ui.esc,P=S.planner,T=S.targets
if(!S.replaced.has('F11'))return
const host=S.host('F11')
const WEEKDAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],ORDER=[1,2,3,4,5,6,0]
const COLOURS=[['#5b8def','Blue'],['#4ecdc4','Teal'],['#f0a05a','Orange'],['#ef6b6b','Coral'],['#ffd166','Yellow'],['#f472b6','Pink'],['#38bdf8','Sky'],['#e0915a','Clay'],['#a78bfa','Violet'],['#8bc34a','Green'],['#ff7eb6','Rose'],['#94a3b8','Slate']]
// 'blue' is the stored value of the default look, which is mint.
const ACCENTS=[['blue','Mint','#2f9c86'],['azure','Blue','#4a7fe0'],['green','Green','#1fa37a'],['purple','Purple','#8b5cf6'],['orange','Orange','#e8731f'],['pink','Pink','#db4f8b']]
const TYPES=[['','Not set'],['theory','Theory'],['theory_practical','Theory and practical'],['practical','Practical only']]
const SECTIONS={plan:['schedule','todos','timer','exams','attendance','marks'],review:['srs','analytics','logs']}
const legacyKey=id=>({timer:'lobdell',exams:'exam'})[id]||id
const DEFAULTS={pomodoroDuration:45,breakDuration:10,defaultBuffer:'',weekStart:'monday',autoHideCompleted:false,showTimeRemaining:true,notifyBlockStart:true,notifyBreaks:true,notifySounds:false,reminderBefore:5,blockAlerts:'one',themeMode:'dark',accentColor:'blue',fontSize:'medium',reducedMotion:false,autoDailyReview:true}
const GOALS={0:4,1:8,2:8,3:8,4:8,5:8,6:6}

const state={query:'',errors:{},typed:{},open:new Set(),add:{code:'',hours:''},paste:'',pasteOpen:false,draft:null,hold:{},points:null,lastDownload:0,asked:null,firstSeen:0,space:null,persisted:null,expanded:new Set(),page:null,busy:false}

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
 if(settings.accentColor&&settings.accentColor!=='blue'&&ACCENTS.some(a=>a[0]===settings.accentColor))root.dataset.accent=settings.accentColor
 else delete root.dataset.accent
 window.paintMode?.()
 syncLegacy()
 try{updatePreferences()}catch{}
}
// Older code still reads these hidden fields.
function syncLegacy(){
 const accents=document.getElementById('accentColor')
 if(accents instanceof HTMLSelectElement&&!accents.querySelector('[value=azure]'))accents.add(new Option('Blue','azure'))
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
 run('Theme: '+(value==='auto'?'System':value==='dark'?'Dark':'Light'),()=>{chooseMode(value);persist()})
}
function textSize(value){
 run('Text size: '+cap(value),()=>{settings.fontSize=value;persist();localStorage.setItem('fontSize',value==='medium'?'normal':value);applyVisual()})
}
function sound(value){
 run('Timer sound: '+cap(value),()=>{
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

// Everything that follows a subject, in words.
const counts=(id,into)=>S.subjects.impact(id,into).parts.map(x=>x.count+' '+x.label)
const list=items=>items.length<2?items.join(''):items.slice(0,-1).join(', ')+' and '+items.at(-1)

// One question at a time. The field reports the same change again when the question takes its focus.
let asking=false
// Puts the stored code back into its field, and the caret with it.
function putBack(id){
 const key='code:'+id,el=/** @type {HTMLInputElement|null} */(host.querySelector('[data-k="'+CSS.escape(key)+'"]'))
 delete state.errors[key];delete state.typed[key]
 if(el){el.value=S.subjects.get(id)?.code||'';el.focus({preventScroll:true})}
 schedule()
}
async function rename(id,value){
 if(asking)return
 const x=S.subjects.get(id),to=String(value).trim()
 if(!x||to===x.code)return clear('code:'+id)
 const other=live().concat(S.subjects.list({archived:true})).find(s=>s.id!==id&&s.code.toLowerCase()===to.toLowerCase())
 if(other){if(!(await merge(id,other.id)))putBack(id);return}
 const problem=S.subjects.problem(to,id)
 if(problem)return fail('code:'+id,problem,to)
 const moved=counts(id),from=x.code
 asking=true
 try{
  if(moved.length&&!(await asks('Rename '+from+' to '+to+'?','<p>'+esc('This also updates '+list(moved)+'.')+'</p><p>'+esc(from+' still finds this subject when you type it. A restore point is saved first.')+'</p>','Rename')))return putBack(id)
  if(S.subjects.get(id)?.code!==from)return putBack(id)
  if(moved.length)await protect('Before renaming '+from+' to '+to)
  delete state.errors['code:'+id];delete state.typed['code:'+id]
  // A refused save keeps the typed code in its field.
  if(S.subjects.rename(id,to).problem)state.typed['code:'+id]=to
  state.focus='code:'+id
  schedule()
 }finally{asking=false}
}
// Returns true once the two subjects are one.
async function merge(fromId,toId){
 const from=S.subjects.get(fromId)
 if(!from||asking)return false
 asking=true
 try{
  if(!toId){
   const others=S.subjects.list({archived:true}).filter(x=>x.id!==fromId)
   const v=await ui.form({title:'Merge '+from.code,body:'Choose the subject to keep.',action:'Next',fields:[{name:'to',label:'Keep',type:'select',options:others.map(x=>[x.id,x.code+(x.name?' · '+x.name:'')])}]})
   if(!v)return false
   toId=v.to
  }
  const to=S.subjects.get(toId),moved=counts(fromId),{clashes}=S.subjects.impact(fromId,toId)
  const html='<p>'+esc(to.code+' is kept, with its '+hrs(+to.weeklyHours||0)+' weekly target. '+(moved.length?list(moved)+' move to '+to.code+'. ':from.code+' has no records to move. ')+from.code+' and its '+hrs(+from.weeklyHours||0)+' target are removed.')+'</p>'+
   (clashes.length?'<div class="f11-clash"><p><strong>Check these after the merge</strong></p><ul>'+clashes.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div>':'')+'<p>'+esc(from.code+' still finds '+to.code+' when you type it. A restore point is saved first.')+'</p>'
  if(!(await asks('Merge '+from.code+' into '+to.code+'?',html,'Merge')))return false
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
  state.focus='code:'+toId
  schedule()
  return true
 }finally{asking=false}
}
// The control that takes the focus once a subject has left the list.
const neighbour=id=>{const rows=live().map(x=>x.id),i=rows.indexOf(id),next=i<0?null:rows[i+1]||rows[i-1];return next?'code:'+next:'add:code'}
async function archive(id){
 const x=S.subjects.get(id),kept=counts(id)
 if(!(await ui.confirm({title:'Archive '+x.code+'?',body:'It leaves subject lists, and the weekly total drops by '+hrs(+x.weeklyHours||0)+'. '+(kept.length?'Its '+list(kept)+' stay.':'It has no records yet.'),action:'Archive'})))return
 state.focus=neighbour(id)
 run(x.code+' archived',()=>{S.subjects.archive(id);syncTarget()})
 closePage()
}
const restore=id=>run(S.subjects.get(id).code+' restored',()=>{S.subjects.archive(id,false);syncTarget()})
function remove(id){
 const x=S.subjects.get(id),kept=counts(id),others=S.subjects.list({archived:true}).length>1
 const next=neighbour(id)
 const go=()=>{sheet.close();state.focus=next;run(x.code+' removed. Its records were kept.',()=>{S.subjects.remove(id);syncTarget()});closePage()}
 const sheet=ui.sheet({title:'Remove '+x.code+'?',kind:'ask',
  content:'<p>'+esc(kept.length?x.code+' is used by '+list(kept)+'. Removing the subject keeps those records under the code '+x.code+'.':x.code+' has no records.')+'</p>'+(x.archived?'':'<p>Archiving hides it and keeps everything linked.</p>'),
  actions:[{label:'Cancel'},
   ...(x.archived?[]:[{label:'Archive instead',primary:true,run:()=>{sheet.close();archive(id)}}]),
   ...(kept.length&&others?[{label:'Move records',run:()=>{sheet.close();merge(id)}}]:[]),
   {label:'Remove subject only',danger:true,run:go}]})
 sheet.el.querySelector('footer button').focus()
}
// The list speaks a bare position first, so the named one follows it.
const tellMove=(name,index,total)=>{const text=name+' moved to position '+(index+1)+' of '+total;setTimeout(()=>ui.say(text),90);return text}
const reorder=(id,index)=>{
 const ids=live().map(x=>x.id)
 ids.splice(ids.indexOf(id),1);ids.splice(index,0,id)
 run(tellMove(S.subjects.get(id).code,index,ids.length),()=>S.subjects.reorder(ids))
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
// "BIO150: Biology" holds a code and a name, as a line of a pasted list does.
/** @returns {any} */
function readSubject(text){
 const line=String(text??'').trim(),row=CODE.test(line)&&!line.includes('\n')?parseList(line).rows[0]:null
 if(row&&(row.name||row.credits!=null||row.hours!=null))return{code:row.code,...(row.name&&{name:row.name}),...(row.credits!=null&&{credits:row.credits}),...(row.hours!=null&&{hours:row.hours})}
 if(row?.number!=null)return{code:row.code,hours:row.number}
 const cut=/^([^:]{1,24}?)\s*:\s*(.*)$/.exec(line)
 return cut?{code:cut[1],...(cut[2]&&{name:cut[2]})}:{code:line}
}
function addSubjectRow(){
 const{code,name,credits,hours:said}=readSubject(state.add.code),typed=state.add.hours!==''
 const suggested=!typed&&said==null&&credits>0,hours=typed?+state.add.hours:said??(suggested?Math.round(credits*(+settings.studyHoursPerCredit||1.5)*2)/2:4)
 let problem=!code?'Enter a subject code':S.subjects.problem(code)
 state.add.bad=''
 if(!problem&&!(hours>=0&&hours<=60)){problem='Use 0 to 60 hours';state.add.bad='hours'}
 if(problem){state.errors.add=problem;state.focus='add:'+(state.add.bad||'code');return draw()}
 delete state.errors.add
 if(S.subjects.add({code,...(name&&{name}),...(credits!=null&&{credits}),weeklyHours:hours,targetSource:suggested?'credits':'student'}).problem)return draw()
 state.add={code:'',hours:''}
 draw()
 // A redraw keeps the text of the field in focus, so both fields are emptied here for the next code.
 for(const f of['hours','code']){const el=host.querySelector('[data-k="add:'+f+'"]');if(el){el.value='';el.focus()}}
}

// ---------- Subject page ----------

const CUT={task:'task',exam:'exam',note:'note',session:'session',block:'block'}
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
 if(p.sheet.body.contains(document.activeElement)&&document.activeElement.matches('input,select,option'))return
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
  if(b.dataset.alias){S.subjects.update(id,{aliases:S.subjects.get(id).aliases.filter(a=>a!==b.dataset.alias)},{message:'“'+b.dataset.alias+'” no longer finds '+S.subjects.get(id).code});fresh();sheet.body.querySelector('[data-alias],[data-p=alias]').focus()}
  if(b.dataset.cut){
   const[kind,...rest]=b.dataset.cut.split(':'),row=b.closest('li'),name=row.querySelector('.title').textContent
   const cuts=[...sheet.body.querySelectorAll('[data-cut]')],i=cuts.indexOf(b),near=[cuts[i+1],cuts[i-1]].filter(Boolean).map(x=>x.dataset.cut)
   run('“'+name+'” unlinked from '+S.subjects.get(id).code+'. The '+(CUT[kind]||kind)+' was kept.',()=>S.quietly(()=>unlinkers[kind](rest.join(':'))))
   fresh()
   // The rest of a long group moves up, so the next row may be a new one.
   const next=near.map(k=>sheet.body.querySelector('[data-cut="'+CSS.escape(k)+'"]')).find(Boolean)||sheet.body.querySelector('[data-cut],[data-p=name]')
   next?.focus()
  }
 })
}
S.onOpen('settings',target=>{
 if(target.action==='target')setTimeout(()=>focusTarget(target.id))
 else if(target.kind==='subject'&&target.record)setTimeout(()=>openPage(String(target.id)))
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
  // Numbers with a unit are read from the end, so credits and hours can stand in one line. A last number may stand alone.
  const said={}
  let body=line,number=null
  for(;;){
   const tail=body.match(/^(.*?)(?:[\s,;:=|(]+(\d+(?:\.\d+)?)\s*(h|hrs?|hours?|cr|credits?)?(?:\s*(?:\/|per|a|each)\s*(?:wk|week))?\)?)$/i),kind=unit(tail?.[3])
   if(!tail||!tail[1].trim()||(kind?said[kind]!=null:number!=null||Object.keys(said).length))break
   if(kind)said[kind]=+tail[2];else number=+tail[2]
   body=tail[1].trim()
   if(!kind)break
  }
  body=body.replace(/[\s,;:=|(]+$/,'')
  const coded=body.match(CODE)
  if(coded){
   const name=body.slice(coded[0].length).replace(/^[\s:,\-–|]+/,'').trim()
   const row={code:(coded[1]+coded[2]).toUpperCase(),name,from:'Your list'}
   Object.assign(row,said,number!=null&&{[name?'credits':'number']:number})
   rows.push(row)
  }else if(body.length<=24&&(number!=null||Object.keys(said).length||/^[A-Za-z][\w&+.]*$/.test(body))){
   const row={code:body,name:'',from:'Your list',...said,...(number!=null&&{hours:number})}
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
  // Rows found in other records wait for a tick once a list is pasted.
  r.use=edit.use??!(r.extra&&rows.length)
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
 const done=run(state.hadSubjects?'Added '+list(rows.map(r=>String(r.code).trim())):'Term set up with '+ui.plural(rows.length,'subject'),()=>{
  for(const r of rows)S.subjects.add({code:String(r.code).trim(),weeklyHours:Math.max(0,Math.min(60,+r.hours||0)),name:r.name||undefined,credits:r.credits??undefined,color:r.color,
   targetSource:r.hoursFrom==='Suggested'?'credits':'student',...(r.alias&&{aliases:[r.alias]})})
  settings.setup={...settings.setup,started:true}
  persist()
  syncTarget()
  if(state.hold.split)split()
 })
 // A refused save keeps the pasted list.
 if(done?.problem)return draw()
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
  '<div class="fx-actions">'+kit.button(n?'Add '+ui.plural(n,'subject'):'Add subjects',{kind:'primary',attrs:{'data-act':'setup','data-k':'setup',disabled:!n}})+'<small class="fx-note">'+esc(sum?hrs(sum)+' a week':'No weekly hours yet')+(draft.rows.some(r=>r.extra&&!r.use&&!r.problem)&&state.paste.trim()?'. Rows found in other records stay out until you tick them':'')+'</small></div></div>'
}
const narrow=matchMedia('(max-width:760px)')
narrow.addEventListener('change',()=>{state.review?.close();schedule()})
function pasteHtml(){
 const box='<textarea class="fx-input f11-paste" rows="4" data-k="paste" aria-label="Paste your subjects or portal marks" placeholder="Paste your course list or portal marks. For example:&#10;CSE205: Data Structures 4&#10;MTH166 6">'+esc(state.paste)+'</textarea>'
 return box+'<div data-part="'+(narrow.matches?'review':'draft')+'">'+(narrow.matches?reviewButton():draftHtml())+'</div>'
}
function reviewButton(){
 const draft=buildDraft(),n=accepted(draft).length||draft.rows.length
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
  if(!P.term.save(next).problem)for(const f of ['name','start','end'])delete state.typed['term:'+f]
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
 if(!result||result.problem==='Choose dates in order'){state.errors.newhol='Choose dates in order';return draw()}
 if(result.problem)return draw()
 delete state.errors.newhol
 for(const f of ['name','start','end','kind'])delete state.typed['newhol:'+f]
 draw()
}
function addFollows(){
 const date=state.typed['newfol:date'],follows=+(state.typed['newfol:day']??1)
 if(!date){state.errors.newfol='Choose a date';return draw()}
 delete state.errors.newfol
 if(!run(short(date)+' follows '+WEEKDAYS[follows],()=>P.term.setOverride(date,{follows}))?.problem)delete state.typed['newfol:date']
 draw()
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
 if(await ui.confirm({title:'Remove '+t.name+'?',body:'Its dates, '+ui.plural(t.holidays.length,'holiday')+' and day changes are removed. Attendance marks and study records stay.',action:'Remove term',danger:true})){state.focus='term:name';P.term.remove(id)}
}

// ---------- What a backup holds ----------

const LIVE='study_live_session_v1'
const jsonOf=raw=>{try{return JSON.parse(raw)}catch{return null}}
const isObj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const rowsIn=v=>Array.isArray(v)?v.filter(isObj):[]
/** @param {any} o @param {(k:string,v:any)=>any} fn */
const each=(o,fn)=>Object.entries(isObj(o)?o:{}).flatMap(([k,v])=>fn(k,v)??[])
const low=text=>ui.fold(text).trim()
const fullName=name=>low(name).replace(/\s*:\s*/,':').replace(/\s+/g,' ')
const leadOf=name=>String(name??'').split(':')[0].trim()
const canon=v=>JSON.stringify(v,(k,x)=>isObj(x)?Object.fromEntries(Object.entries(x).filter(([,y])=>y!=null).sort(([m],[n])=>m<n?-1:1)):x)
// A row has the id and name of a record. alt finds the same record under another id, and who tells two records with one id apart.
/** @param {any} id @param {any} name @param {any} value @param {any} [more] */
const R=(id,name,value,more={})=>({id:String(id),name:String(name||'Untitled').replace(/\s+/g,' ').trim().replace(/^(.{60}).{3,}$/,'$1…'),value,...more})
/** @type {(x:any,at?:any)=>any} */
const plain=x=>isObj(x)?R(x.id??canon(x),x.name||x.title||x.label||x.text||x.subject||'',x):R(canon(x),x,x)
const onDay=key=>/^\d{4}-\d\d-\d\d$/.test(key)?short(key):String(key)
const codeFor=id=>S.subjects.get(id)?.code||String(id)
/** @type {Record<string,(x:any,at?:any)=>any>} */
const ROW={
 subject:x=>R(x.id??low(x.code),x.code,x,{alt:low(x.code)}),
 // A task that got a new number here is found again by its name and the day it was made or is due.
 task:x=>R(x.id??low(x.task),x.task,x,{alt:[low(x.task),x.createdAt??x.dueDate??''].join('|')}),
 exam:x=>R(x.id??canon(x),[x.subject,x.name||x.kind].filter(Boolean).join(' '),x,{alt:low([x.subject,x.name,x.date].join('|'))}),
 note:x=>R(x.id??canon(x),x.text,x,{alt:low(x.text)+'|'+x.createdAt}),
 // Two courses can share a code, such as a lecture and its lab, so only the full name finds one without its id.
 course:x=>R(x.id??low(x.name),x.name,x,{alt:fullName(x.name),who:leadOf(x.name)}),
 term:x=>R(x.id??low(x.name),x.name,{...x,subjects:null},{alt:low(x.name)}),
 mark:(x,term)=>R(x.id??low(x.name),x.name+(term?.name?' in '+term.name:''),x,{alt:fullName(x.name),who:leadOf(x.name)}),
 block:(x,day)=>R(day+'|'+(x.id??[x.time,x.activity,x.type].join('|')),day[0].toUpperCase()+day.slice(1)+' '+x.time+' '+(x.title||x.activity||''),x,{alt:day+'|'+[x.time,x.activity,x.type].join('|'),who:x.activity,own:x.id}),
 card:(x,deck)=>R(deck+'|'+x.id,x.front,x,{alt:deck+'|'+low(x.front),own:x.id}),
 template:x=>R(x.id??low(x.name),x.name,x,{alt:low(x.name)}),
 deadline:x=>R(x.id??canon(x),x.label,x,{alt:low([x.label,x.date].join('|'))}),
 daily:x=>R(x.id??x.date,'Daily review of '+onDay(x.date),x,{alt:x.date}),
 holiday:x=>R(x.id??x.start,(x.name||'Holiday')+', '+onDay(x.start),x,{alt:low(x.name)+'|'+x.start}),
 // Older rows have no id. A time to the millisecond names one row, and a rounded time needs the reason too.
 distraction:x=>{const at=new Date(x.time).getTime();return R(x.id??canon(x),'Distraction, '+when(x.time),x,{alt:at%1000?String(at):[at||x.time,low(x.reason??x.text??'')].join('|')})},
 override:x=>R(x.id??x.date,onDay(x.date)+(x.follows!=null?' follows '+WEEKDAYS[x.follows]:' runs a class'),x,{alt:x.date+'|'+(x.blockId||'')})
}
const runsIn=(v,gone)=>{
 const groups=new Map()
 for(const x of rowsIn(v))if(!!x.removed===gone)groups.set(x.groupId||x.id,[...(groups.get(x.groupId||x.id)||[]),x])
 return[...groups].map(([id,list])=>R(id,/** @type {any} */(S.sessions).name({...list[0],start:Math.min(...list.map(x=>x.start)),durationSec:list.reduce((n,x)=>n+x.durationSec,0)}),list))
}
const dated=(field,word)=>v=>each(v?.days,(d,x)=>each(x?.[field],(id,y)=>R(d+'|'+id,word+' on '+onDay(d),y)))
// Every kind of record in the backup: its key, its name for one and for many, and its rows.
/** @type {[string,string,string,(v:any)=>any[]][]} */
const KINDS=[
 ['study_subjects_v1','subject','subjects',v=>rowsIn(v).map(x=>ROW.subject(x))],
 ['todosState_v4','task','tasks',v=>rowsIn(v?.todos).map(x=>ROW.task(x))],
 ['exams_v1','exam','exams',v=>rowsIn(v).map(x=>ROW.exam(x))],
 ['study_sessions_v1','study session','study sessions',v=>runsIn(v,false)],
 ['study_sessions_v1','removed session','removed sessions',v=>runsIn(v,true)],
 [LIVE,'running session','running sessions',v=>rowsIn(v?.segments).length?[R(v.id,(S.subjects.get(v.segments.at(-1).subjectId)?.code||'Free study')+' timer started '+when(v.startedAt||v.segments[0].start),v)]:[]],
 ['scheduleState_v4','weekly block','weekly blocks',v=>each(v?.slotsByDay,(d,list)=>rowsIn(list).map(x=>ROW.block(x,d)))],
 ['scheduleState_v4','older weekly change','older weekly changes',v=>['adjustments','skippedSlots','bufferChoices'].flatMap(f=>each(v?.[f],(k,x)=>x?R(f+'|'+k,k.replace('-',' block '),x):[]))],
 ['study_schedule_dates_v1','skipped block','skipped blocks',dated('skips','Skip')],
 ['study_schedule_dates_v1','moved block','moved blocks',dated('shifts','Move')],
 ['study_schedule_dates_v1','buffer choice','buffer choices',dated('buffers','Buffer choice')],
 ['study_schedule_dates_v1','block outcome','block outcomes',dated('outcomes','Outcome')],
 ['study_schedule_dates_v1','one-off block','one-off blocks',v=>each(v?.days,(d,x)=>rowsIn(x?.blocks).map(b=>R(b.id??d+b.time,(b.title||b.activity||'Block')+' on '+onDay(d)+', '+b.time,b)))],
 ['study_term_v1','term','terms',v=>rowsIn(v?.terms).map(x=>R(x.id,x.name,{...x,holidays:null,overrides:null},{alt:low(x.name)+'|'+x.start}))],
 ['study_term_v1','holiday or exam week','holidays and exam weeks',v=>rowsIn(v?.terms).flatMap(t=>rowsIn(t.holidays).map(x=>ROW.holiday(x)))],
 ['study_term_v1','changed day','changed days',v=>rowsIn(v?.terms).flatMap(t=>rowsIn(t.overrides).map(x=>ROW.override(x)))],
 ['study_week_targets_v1','target for one week','targets for one week',v=>each(v,(week,x)=>each(x,(id,h)=>R(week+'|'+id,codeFor(id)+' '+hrs(+h)+', week of '+onDay(week),h)))],
 ['attendanceState_v1','attendance course','attendance courses',v=>rowsIn(v?.subjects).map(x=>ROW.course(x))],
 ['attendanceState_v1','day of attendance marks','days of attendance marks',v=>each(v?.dayLog,(d,x)=>R(d,'Marks of '+onDay(d),x))],
 ['attendanceState_v1','extra class','extra classes',v=>each(v?.makeups,(d,list)=>rowsIn(list).map(x=>R(d+'|'+x.id+'|'+(x.slot??''),'Extra class on '+onDay(d),x)))],
 ['attendanceState_v1','older timetable class','older timetable classes',v=>each(v?.timetable,(d,list)=>Array.isArray(list)?list.map((x,i)=>R(d+'|'+i,'Older class '+(i+1)+', '+(WEEKDAYS[d]||d),x)):[])],
 ['marksState_v1','marks term','marks terms',v=>rowsIn(v?.semesters).map(x=>ROW.term(x))],
 ['marksState_v1','marks course','marks courses',v=>rowsIn(v?.semesters).flatMap(t=>rowsIn(t.subjects).map(x=>ROW.mark(x,t)))],
 ['studypro_v7_srs','flashcard','flashcards',v=>each(v,(deck,cards)=>each(cards,(id,x)=>ROW.card({...x,id},deck)))],
 ['study_reviews_v1','card review','card reviews',v=>rowsIn(v?.rows).map(x=>R(x.id,'Card review, '+when(x.at),x))],
 ['study_reviews_v1','review run','review runs',v=>rowsIn(v?.runs).map(x=>R(x.id,'Review run, '+when(x.start),x))],
 ['quickNotes_v1','note','notes',v=>rowsIn(v).map(x=>ROW.note(x))],
 ['study_links_v1','link between records','links between records',v=>rowsIn(v).filter(x=>!x.off).map(x=>R(x.id,String(x.type||'link').replace('-',' to '),x))],
 ['study_links_v1','hidden suggestion','hidden suggestions',v=>rowsIn(v).filter(x=>x.off).map(x=>R(x.id,x.key,x,{alt:x.key}))],
 ['customTemplates_v1','task template','task templates',v=>rowsIn(v).map(x=>ROW.template(x))],
 ['studypro_v7_deadlines','deadline','deadlines',v=>rowsIn(v).map(x=>ROW.deadline(x))],
 ['study_task_prefs_v1','saved task view','saved task views',v=>rowsIn(v?.views).map(x=>plain(x))],
 ['dailyReviews_v1','daily review','daily reviews',v=>rowsIn(v).map(x=>ROW.daily(x))],
 ['study_week_reviews_v1','weekly review','weekly reviews',v=>rowsIn(v).map(x=>R(x.id,'Week of '+onDay(x.id),x))],
 ['distractions_v1','distraction','distractions',v=>rowsIn(v?.log).map(x=>ROW.distraction(x))],
 ['study_log_checks_v1','answered log check','answered log checks',v=>rowsIn(v).map(x=>R(x.id,String(x.key||x.kind||'Log check'),x))],
 ['study_recent_v1','learned place','learned places',v=>rowsIn(v).map(x=>plain(x))],
 ['timerHistory_v1','timer history entry','timer history entries',v=>rowsIn(v).map(x=>R(x.id??canon(x),x.task||x.subject,x))],
 ['lobdellSessions_v1','focus cycle','focus cycles',v=>rowsIn(v).map(x=>R(x.id??canon(x),(x.subject||'Focus')+' cycle, '+onDay(x.date),x))],
 ['sessionRatings_v1','session rating','session ratings',v=>rowsIn(v).map(x=>R(x.id??canon(x),x.subject||'Rating',x))],
 ['studypro_v7_session_history','older session row','older session rows',v=>rowsIn(v).map(x=>R(x.sid??canon(x),x.subject,x))],
 ['analyticsState_v4','daily study total','daily study totals',v=>rowsIn(v?.dailyHistory).map(x=>R(x.date,onDay(x.date)+', '+hrs(+x.hours||0),x))],
 ['achievements_v1','achievement','achievements',v=>(Array.isArray(v)?v:[]).map(x=>plain(x))],
 ['studypro_v7_planned','older planned task','older planned tasks',v=>each(v,(slot,list)=>(Array.isArray(list)?list:[]).map(id=>R(slot+'|'+id,slot.replace('-',' block '),id)))]]
// Everything else a backup holds is a choice or a total, and not a list of records.
const PARTS={settings_v4:'Settings and goals',theme:'Appearance',fontSize:'Appearance',viewMode:'Appearance',accessibilitySettings_v5:'Accessibility',smartFeatures_v5:'Smart options',hapticsEnabled:'Haptic feedback',timerSound:'Timer sound',
 v8_nav_prefs:'Section order',sectionLayout_v1:'Section order',collapsedSections_v5:'Open and closed groups',study_task_prefs_v1:'Task list options',study_focus_prefs_v1:'Timer options',study_custom_timer:'Custom timer',pomodoroVariant:'Timer options',sessionGoal:'Session goal',exam_view_v1:'Exam order',
 study_today_v1:'Choices for today',lastDailyReview:'Last daily review date',weeklyGoals_v1:'Older weekly goals',subjectColors_v1:'Older subject colours',subjectGrades_v1:'Older subject grades',hourlyStudyData_v1:'Study time by hour',scheduleAccuracy_v1:'Schedule accuracy',analyticsState_v4:'Study totals of this week',
 todosState_v4:'Task totals and streak',scheduleState_v4:'Open day in Schedule',attendanceState_v1:'Attendance options',marksState_v1:'Marks options',study_term_v1:'Current term',study_schedule_dates_v1:'Schedule confirmations',distractions_v1:'Distraction count',study_ledger_meta_v1:'Session log state',
 lobdellState_v4:'Older timer state',activeTimer:'Older timer state',v8_last_tab:'Last open page',v8_last_sub_plan:'Last open page',v8_last_sub_review:'Last open page',v8_last_sub_more:'Last open page',studypro_v7_state:'Older app state'}
// A key that neither list knows is still named, so nothing changes unseen.
const partName=key=>PARTS[key]||KINDS.find(k=>k[0]===key)?.[2].replace(/^./,c=>c.toUpperCase())||'Other saved data ('+key+')'
const rowsFor=(kind,value)=>{try{return kind[3](value)}catch{return[]}}
const countKinds=storage=>KINDS.map(k=>[k,rowsFor(k,jsonOf(storage[k[0]])).length]).filter(([,n])=>n)

// True when a holds everything that b says.
const covers=(a,b)=>b==null||(Array.isArray(a)&&Array.isArray(b)?a.length===b.length&&b.every((x,i)=>covers(a[i],x)):isObj(a)&&isObj(b)?Object.keys(b).every(k=>covers(a[k],b[k])):canon(a)===canon(b))
// The app fills these again, so an older file without them still holds the same record.
const REFILLED=['subjectId','id','color']
const alike=(a,b)=>covers(a,b)&&covers(b,isObj(a)&&isObj(b)?Object.fromEntries(Object.entries(a).filter(([k])=>!REFILLED.includes(k)||k in b)):a)
// Short numbers repeat from file to file, so an id says little when the record was made at another time or has another name.
const strong=id=>typeof id==='number'?id>=1e11:String(id).length>=8&&!/^\d{1,10}$/.test(String(id))
const born=x=>x?.createdAt==null?null:new Date(x.createdAt).getTime()||null
const OWNED=new Set(['tasks','exams','notes','attendance courses','marks terms','marks courses','flashcards','weekly blocks','deadlines','task templates'])
const stranger=(m,t)=>{
 if(strong(m.own??m.value?.id??m.id))return false
 const a=born(m.value),b=born(t.value)
 return a&&b?a!==b:low(m.who??m.name)!==low(t.who??t.name)
}
// Finds the row here for each row of the file, first by id and then by what it says. A row here is used once, so a second row with the same name counts as new.
function pairUp(mine,theirs,odd=(m,t)=>false){
 const ids=new Map(mine.map(x=>[x.id,x])),alts=new Map(),used=new Set(),hits=new Map()
 for(const t of theirs){const m=ids.get(t.id);if(m&&!used.has(m)&&!odd(m,t)){used.add(m);hits.set(t,m)}}
 for(const m of mine)if(m.alt&&!used.has(m))alts.set(m.alt,[...(alts.get(m.alt)||[]),m])
 for(const t of theirs){const m=!hits.has(t)&&t.alt&&alts.get(t.alt)?.shift();if(m){used.add(m);hits.set(t,m)}}
 return{ids,used,hits}
}
function match(mine,theirs,own){
 const{used,hits}=pairUp(mine,theirs,own?stranger:undefined)
 return{fresh:theirs.filter(t=>!hits.has(t)),pairs:theirs.filter(t=>hits.has(t)).map(t=>[hits.get(t),t]),gone:mine.filter(x=>!used.has(x))}
}

// ---------- Adding what is missing ----------

// The file's rows take the ids and codes this device uses for the same records. A record that only shares its number with another one gets a new number.
function align(now,theirs){
 /** @type {Record<string,Map<string,any>>} */
 const maps={subject:new Map(),task:new Map(),exam:new Map(),note:new Map(),course:new Map(),mark:new Map(),component:new Map(),block:new Map(),card:new Map()}
 const codes=new Map(),renumbered=[]
 let next=Date.now()
 const made=id=>typeof id==='number'?++next:S.uid('im-')
 const adopt=(kind,mine,list,row,at)=>{
  const theirs=rowsIn(list).map(x=>row(x,at)),{ids,hits}=pairUp(rowsIn(mine).map(x=>row(x,at)),theirs,stranger)
  return rowsIn(list).map((x,i)=>{
   const t=theirs[i],hit=ids.get(t.id),same=hits.get(t)
   if(same){
    if(x.id==null||same.value.id==null||same.value.id===x.id)return x
    maps[kind]?.set(String(x.id),same.value.id)
    return{...x,id:same.value.id}
   }
   if(!hit)return x
   const id=made(x.id)
   maps[kind]?.set(String(x.id),id)
   renumbered.push([t.name,hit.name])
   return{...x,id}
  })
 }
 const T=structuredClone(theirs),N=key=>now[key]
 if(T.study_subjects_v1){
  const mine=S.subjects.list({archived:true})
  T.study_subjects_v1=rowsIn(T.study_subjects_v1).map(x=>{
   const m=mine.find(s=>x.id&&s.id===x.id)||mine.find(s=>low(s.code)===low(x.code))||mine.find(s=>s.aliases?.some(a=>low(a)===low(x.code)))
   if(!m)return x
   if(x.id&&x.id!==m.id)maps.subject.set(x.id,m.id)
   if(x.code!==m.code)codes.set(x.code,m.code)
   return{...x,id:m.id,code:m.code}
  })
 }
 if(codes.size)for(const key of Object.keys(T))if(S.places[key]&&T[key])try{T[key]=S.places[key](T[key],v=>codes.get(v)??v)}catch{}
 if(T.todosState_v4)T.todosState_v4.todos=adopt('task',N('todosState_v4')?.todos,T.todosState_v4.todos,ROW.task)
 if(T.exams_v1)T.exams_v1=adopt('exam',N('exams_v1'),T.exams_v1,ROW.exam)
 if(T.quickNotes_v1)T.quickNotes_v1=adopt('note',N('quickNotes_v1'),T.quickNotes_v1,ROW.note)
 if(T.customTemplates_v1)T.customTemplates_v1=adopt('template',N('customTemplates_v1'),T.customTemplates_v1,ROW.template)
 if(T.studypro_v7_deadlines)T.studypro_v7_deadlines=adopt('deadline',N('studypro_v7_deadlines'),T.studypro_v7_deadlines,ROW.deadline)
 if(T.attendanceState_v1){
  const s=T.attendanceState_v1,id=v=>maps.course.get(String(v))??v
  s.subjects=adopt('course',N('attendanceState_v1')?.subjects,s.subjects,ROW.course)
  for(const log of Object.values(s.dayLog||{}))log.classes=rowsIn(log.classes).map(r=>({...r,subjectId:id(r.subjectId)}))
  for(const[d,list]of Object.entries(s.makeups||{}))s.makeups[d]=rowsIn(list).map(r=>({...r,id:id(r.id)}))
  for(const[d,list]of Object.entries(s.timetable||{}))s.timetable[d]=(Array.isArray(list)?list:[]).map(r=>isObj(r)?{...r,id:id(r.id)}:id(r))
 }
 if(T.marksState_v1){
  T.marksState_v1.semesters=adopt('term',N('marksState_v1')?.semesters,T.marksState_v1.semesters,ROW.term).map(t=>{
   const list=rowsIn(rowsIn(N('marksState_v1')?.semesters).find(x=>String(x.id)===String(t.id))?.subjects),was=rowsIn(t.subjects)
   // Exams point at the parts of a course, so a course under a new number gives its parts new numbers too.
   return{...t,subjects:adopt('mark',list,was,ROW.mark).map((x,i)=>x===was[i]||list.some(y=>y.id===x.id)?x:{...x,components:rowsIn(x.components).map(c=>{const id=made(c.id);maps.component.set(String(c.id),id);return{...c,id}})})}
  })
 }
 if(T.scheduleState_v4?.slotsByDay)for(const[d,list]of Object.entries(T.scheduleState_v4.slotsByDay))T.scheduleState_v4.slotsByDay[d]=adopt('block',N('scheduleState_v4')?.slotsByDay?.[d],list,ROW.block,d)
 if(T.studypro_v7_srs)for(const[deck,cards]of Object.entries(T.studypro_v7_srs)){
  const mine=Object.entries(N('studypro_v7_srs')?.[deck]||{}).map(([id,x])=>({...x,id}))
  T.studypro_v7_srs[deck]=Object.fromEntries(adopt('card',mine,Object.entries(cards||{}).map(([id,x])=>({...x,id})),ROW.card,deck).map(x=>[x.id,x]))
 }
 const FIELDS={subjectId:'subject',taskId:'task',todoId:'task',linkedTodoId:'task',dependsOn:'task',dependencies:'task',previousRecurringId:'task',examId:'exam',examPlanId:'exam',noteId:'note',blockId:'block',cardId:'card',componentId:'component'}
 const to=(kind,id)=>{
  const text=String(id),hit=maps[kind]?.get(text)
  if(hit!==undefined)return typeof id==='string'?String(hit):hit
  const cut=kind==='block'?text.indexOf('~'):-1
  return cut<0?id:text.slice(0,cut+1)+to(kind,text.slice(cut+1))
 }
 const walk=v=>{
  if(Array.isArray(v))return v.map(walk)
  if(!isObj(v))return v
  const out=Object.fromEntries(Object.entries(v).map(([k,x])=>[k,['skips','shifts','buffers','outcomes','confirmed'].includes(k)&&isObj(x)?Object.fromEntries(Object.entries(x).map(([id,y])=>[to('block',id),y])):
   FIELDS[k]&&x!=null?Array.isArray(x)?x.map(y=>isObj(y)?walk(y):to(FIELDS[k],y)):isObj(x)?walk(x):to(FIELDS[k],x):walk(x)]))
  if(maps[v.kind]&&v.id!=null&&!v.start)out.id=to(v.kind,v.id)
  return out
 }
 if(Object.values(maps).some(m=>m.size))for(const key of Object.keys(T))if(key!=='study_subjects_v1')T[key]=walk(T[key])
 if(T.study_week_targets_v1)for(const[week,x]of Object.entries(T.study_week_targets_v1))T.study_week_targets_v1[week]=Object.fromEntries(Object.entries(x||{}).map(([id,h])=>[to('subject',id),h]))
 return{theirs:T,renumbered}
}
// Appends rows that are not here yet. Rows that are here stay exactly as they are.
function union(mine,theirs,row=plain,at){
 const here=Array.isArray(mine)?mine:[],list=Array.isArray(theirs)?theirs:[],rows=list.map(x=>row(x,at)),{ids,hits}=pairUp(here.map(x=>row(x,at)),rows)
 return[...here,...list.filter((x,i)=>!hits.has(rows[i])&&!ids.has(rows[i].id))]
}
const unionMap=(mine,theirs,join)=>{const out={...mine};for(const[k,v]of Object.entries(theirs||{}))out[k]=k in out?join?join(out[k],v,k):out[k]:v;return out}
const ROWS={study_subjects_v1:ROW.subject,exams_v1:ROW.exam,quickNotes_v1:ROW.note,timerHistory_v1:plain,achievements_v1:plain,dailyReviews_v1:ROW.daily,customTemplates_v1:ROW.template,lobdellSessions_v1:plain,sessionRatings_v1:plain,studypro_v7_session_history:plain,studypro_v7_deadlines:ROW.deadline,study_sessions_v1:plain,study_links_v1:plain,study_recent_v1:plain,study_week_reviews_v1:plain,study_log_checks_v1:plain}
/** @type {Record<string,(a:any,b:any)=>any>} */
const NESTED={
 todosState_v4:(a,b)=>({...a,todos:union(a.todos,b.todos,ROW.task)}),
 // Marks of a course that is here stay as they are, because its totals already count them.
 attendanceState_v1:(a,b)=>{
  const here=new Set((a.subjects||[]).map(x=>String(x.id))),extra=log=>({...log,classes:rowsIn(log?.classes).filter(r=>!here.has(String(r.subjectId)))})
  const days=Object.fromEntries(Object.entries(b.dayLog||{}).map(([d,x])=>[d,extra(x)]).filter(([,x])=>x.classes.length))
  return{...a,subjects:union(a.subjects,b.subjects,ROW.course),...((a.dayLog||b.dayLog)&&{dayLog:unionMap(a.dayLog,days,(x,y)=>({...x,classes:[...(x.classes||[]),...y.classes]}))}),
   ...((a.makeups||b.makeups)&&{makeups:unionMap(a.makeups,b.makeups,(x,y)=>union(x,y,r=>R(r.id+'|'+(r.slot??''),'',r)))}),
   ...(!Object.values(a.timetable||{}).some(x=>x?.length)&&b.timetable&&{timetable:b.timetable})}
 },
 marksState_v1:(a,b)=>({...a,semesters:union(a.semesters,b.semesters,ROW.term).map(t=>({...t,subjects:union(t.subjects,rowsIn(b.semesters).find(x=>String(x.id)===String(t.id))?.subjects,ROW.mark)}))}),
 scheduleState_v4:(a,b)=>({...a,slotsByDay:unionMap(a.slotsByDay,b.slotsByDay,(x,y,d)=>union(x,y,ROW.block,d))}),
 studypro_v7_srs:(a,b)=>unionMap(a,b,(x,y)=>unionMap(x,y)),
 study_term_v1:(a,b)=>({...a,current:a.current??b.current,terms:union(a.terms,b.terms).map(t=>{const y=rowsIn(b.terms).find(x=>x.id===t.id);return y?{...t,holidays:union(t.holidays,y.holidays,ROW.holiday),overrides:union(t.overrides,y.overrides,ROW.override)}:t})}),
 study_schedule_dates_v1:(a,b)=>({...a,days:unionMap(a.days,b.days,(x,y)=>({...x,...Object.fromEntries(['skips','shifts','buffers','outcomes'].filter(f=>y[f]).map(f=>[f,unionMap(x[f],y[f])])),...(y.blocks&&{blocks:union(x.blocks,y.blocks)})}))}),
 study_reviews_v1:(a,b)=>({...a,rows:union(a.rows,b.rows),runs:union(a.runs,b.runs)}),
 study_week_targets_v1:(a,b)=>unionMap(a,b,(x,y)=>unionMap(x,y)),
 distractions_v1:(a,b)=>({...a,log:union(a.log,b.log,ROW.distraction)}),
 study_task_prefs_v1:(a,b)=>({...a,...(b.views&&{views:union(a.views,b.views)})}),
 subjectColors_v1:unionMap,subjectGrades_v1:unionMap,
 analyticsState_v4:(a,b)=>{
  const have=new Set((a.dailyHistory||[]).map(d=>d.date))
  return{...a,currentWeekSessions:union(a.currentWeekSessions,b.currentWeekSessions),dailyHistory:[...(a.dailyHistory||[]),...(b.dailyHistory||[]).filter(d=>!have.has(d.date))].sort((x,y)=>x.date<y.date?-1:1)}
 }
}
// Day totals grow by the sessions that arrive on them.
function growDays(raw,rows,only){
 const analytics=jsonOf(raw);if(!analytics)return raw
 analytics.dailyHistory??=[]
 for(const s of rows)if(!s.removed){
  const date=S.sessions.day(s),day=analytics.dailyHistory.find(d=>d.date===date)
  if(only&&!only.has(date))continue
  if(day)day.hours+=s.durationSec/3600
  else analytics.dailyHistory.push({date,hours:s.durationSec/3600})
 }
 return JSON.stringify(analytics)
}
const META='study_ledger_meta_v1',OLD_LOGS={analyticsState_v4:v=>rowsIn(v?.currentWeekSessions),timerHistory_v1:rowsIn,studypro_v7_session_history:rowsIn}
// A copy from before the session log holds its finished sessions in older lists only.
const lacksLog=values=>!rowsIn(jsonOf(values.study_sessions_v1)).length&&Object.entries(OLD_LOGS).some(([key,rows])=>rows(jsonOf(values[key])).length>0)
// Clears the mark that the log was built, so the next load builds it from those lists. Rows that are in the log stay single.
function fillLog(out){
 const all=S.subjects.list({archived:true}),now=code=>S.subjects.byCode(code)?code:all.find(x=>x.aliases?.some(a=>low(a)===low(code)))?.code??code
 for(const key of Object.keys(OLD_LOGS)){const v=jsonOf(out[key]);if(v)try{out[key]=JSON.stringify(S.places[key](v,now))}catch{}}
 out[META]=JSON.stringify({...jsonOf(localStorage.getItem(META)),v:undefined})
 return out
}
function addMissing(values){
 const now=studyBackup.payload().storage,out={},here={},file={}
 for(const[key,raw]of Object.entries(values))if(raw!=null&&(ROWS[key]||NESTED[key])){file[key]=jsonOf(raw);here[key]=jsonOf(now[key])}
 const{theirs,renumbered}=align(here,file)
 for(const[key,next]of Object.entries(theirs)){
  const mine=here[key]
  const whole=mine===null&&key!=='study_task_prefs_v1'?next:ROWS[key]?union(mine,next,ROWS[key]):NESTED[key](mine||{},next)
  if(canon(whole)!==canon(mine??{}))out[key]=JSON.stringify(whole)
 }
 if(out.study_sessions_v1&&now.analyticsState_v4){
  const had=new Set((here.study_sessions_v1||[]).map(x=>x.id)),days=new Set((jsonOf(now.analyticsState_v4).dailyHistory||[]).map(d=>d.date))
  out.analyticsState_v4=growDays(out.analyticsState_v4??now.analyticsState_v4,jsonOf(out.study_sessions_v1).filter(s=>!had.has(s.id)),days)
 }
 if(lacksLog(values)&&Object.keys(OLD_LOGS).some(key=>key in out))fillLog(out)
 return{out,theirs,renumbered}
}

// ---------- Preview ----------

// Compares each kind of record here with the file, for Replace and for Add missing.
function survey(values,adding=true){
 const now=studyBackup.payload().storage,add=adding?addMissing(values):null
 const kinds=KINDS.map(kind=>{
  const[key]=kind,mine=rowsFor(kind,jsonOf(now[key])),inFile=key in values,own=OWNED.has(kind[2])
  const r=inFile?match(mine,rowsFor(kind,jsonOf(values[key])),own):null,changed=r?r.pairs.filter(([m,t])=>!alike(m.value,t.value)):[]
  const row={kind,here:mine.length,after:r?r.fresh.length+r.pairs.length:null,gone:r?.gone||[],changed,fresh:r?.fresh||[]}
  if(!add)return row
  const after=key in add.out?rowsFor(kind,jsonOf(add.out[key])):mine
  const a=key in add.theirs?match(mine,rowsFor(kind,add.theirs[key]),false):{pairs:[],fresh:[]},differs=a.pairs.filter(([m,t])=>!covers(m.value,t.value))
  return{...row,added:after.length,came:after.length-mine.length,same:a.pairs.length-differs.length,differs}
 }).filter(x=>x.here||x.after||x.added)
 const listed=new Set(kinds.filter(x=>x.gone.length||x.changed.length||x.fresh.length).map(x=>x.kind[0]))
 const parts=[...new Set(studyKeys.filter(key=>key in values&&!listed.has(key)&&canon(jsonOf(now[key])??now[key])!==canon(jsonOf(values[key])??values[key])).map(partName))]
 return{kinds,parts,add}
}
const words=list=>list.filter(([n])=>n).map(([n,w])=>n+' '+w).join(', ')
const cap=text=>text.replace(/^./,c=>c.toUpperCase())
function namesHtml(title,kinds,pickRows,open){
 const n=kinds.reduce((a,x)=>a+pickRows(x).length,0)
 return n?'<details class="f11-names"'+(open?' open':'')+'><summary>'+esc(title(n))+'</summary><ul>'+kinds.filter(x=>pickRows(x).length).map(x=>{
  const rows=pickRows(x),names=rows.slice(0,8).map(r=>Array.isArray(r)?r[0].name+(low(r[0].name)===low(r[1].name)?'':' (the file has '+r[1].name+')'):r.name)
  return'<li><strong>'+esc(cap(x.kind[2]))+':</strong> '+esc(names.join('; '))+(rows.length>8?' and '+(rows.length-8)+' more':'')+'</li>'
 }).join('')+'</ul></details>':''
}
function compare(found,verb='replace'){
 const adding=!!found.add,moves=found.kinds.filter(x=>x.gone.length||x.changed.length||x.fresh.length||x.came||x.differs?.length),still=found.kinds.filter(x=>!moves.includes(x))
 const cell=(n,detail)=>'<td>'+n+(detail?'<small>'+esc(detail)+'</small>':'')+'</td>'
 const count=n=>ui.plural(n,'record')
 return(moves.length?'<table class="f11-compare"><thead><tr><th scope="col">Records</th><th scope="col">Here now</th><th scope="col">After '+verb+'</th>'+(adding?'<th scope="col">After adding</th>':'')+'</tr></thead><tbody>'+moves.map(x=>
   '<tr'+(x.after!==null&&(x.gone.length||x.changed.length||x.fresh.length)?' class="changes"':'')+'><th scope="row">'+esc(cap(x.kind[2]))+'</th><td>'+x.here+'</td>'+(x.after===null?'<td>Kept</td>':cell(x.after,words([[x.gone.length,'removed'],[x.changed.length,'changed'],[x.fresh.length,'new']])))+
   (adding?cell(x.added,words([[x.came,'new'],[x.same,'same'],[x.differs.length,'different']])):'')+'</tr>').join('')+'</tbody></table>':'<p>'+(found.kinds.length?'The study records here and in this copy are the same.':'Neither side holds study records.')+'</p>')+
  (still.length?'<p class="fx-note">No change: '+esc(still.map(x=>x.kind[2]+' '+x.here).join(', '))+'.</p>':'')+
  (found.parts.length?'<p class="fx-note">'+cap(verb)+' also changes: '+esc(found.parts.join(', '))+'.</p>':'')+
  namesHtml(n=>cap(verb)+' removes '+count(n),found.kinds,x=>x.gone,true)+
  namesHtml(n=>cap(verb)+' changes '+count(n),found.kinds,x=>x.changed)+
  (adding?namesHtml(n=>'Add missing keeps your version of '+count(n),found.kinds,x=>x.differs,true)+
   (found.add.renumbered.length?'<p class="fx-note">'+found.add.renumbered.slice(0,4).map(([name,other])=>esc('“'+name+'” has the same number as “'+other+'” here, so it is added under a new one.')).join(' ')+(found.add.renumbered.length>4?' '+(found.add.renumbered.length-4)+' more get a new number too.':'')+'</p>':''):'')
}

// ---------- Backup, restore points and storage ----------

const POINTS=10
// aside: the incomplete rows of a file. kept: the rows that the file had set aside before. keep: stores such rows for the next backup.
const files=/** @type {any} */(studyBackup)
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
// The browser does not say whether a download was saved, so the row asks. Only a yes counts as a backup.
function save(data,name){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 const link=Object.assign(document.createElement('a'),{href:url,download:name})
 document.body.append(link);link.click();link.remove()
 setTimeout(()=>URL.revokeObjectURL(url),1000)
 state.asked={at:Date.now(),name}
 S.device.set('askDownload',state.asked)
}
function answerSave(yes){
 const asked=state.asked;if(!asked)return
 state.asked=null
 S.device.set('askDownload',null)
 if(yes){state.lastDownload=asked.at;S.device.set('lastDownload',asked.at)}
 state.focus='act:download'
 ui.say(yes?asked.name+' counts as your last backup':'That download does not count as a backup')
 draw()
}
const started=name=>'Download started: '+name+'. Check your browser’s downloads.'
// A risky action needs a way back first. Without the device store, that is a file.
async function protect(label,name='study-before-change-'){
 const kept=await savePoint(label)
 if(!kept){const file=name+today()+'.json';save(studyBackup.payload(),file);showToast(started(file),'info')}
 return kept
}
// With no restore point, the file is the only way back, so the student confirms it first.
async function fileIsSafe(){
 const name=state.asked?.name
 const yes=await asks('Did the file save?','<p>'+esc('This browser blocks restore points, so '+name+' is the only way back. Look in your browser’s downloads before you go on.')+'</p>','It saved, go on')
 if(yes)answerSave(true)
 return yes
}
function download(){
 const name='study-app-backup-'+today()+'.json'
 try{save(studyBackup.payload(),name);showToast(started(name),'info')}
 catch(error){showToast('The backup could not be made: '+error.message,'error')}
 schedule()
}
// A question with its own markup, with the safe answer in focus.
/** @param {string} title @param {string} html @param {string} action @param {{danger?:boolean}} [options] @returns {Promise<boolean>} */
const asks=(title,html,action,{danger=false}={})=>new Promise(resolve=>{
 const sheet=ui.sheet({title,kind:'ask',content:html,onClose:v=>resolve(v===true),actions:[{label:'Cancel',value:false},{label:action,value:true,primary:!danger,danger}]})
 sheet.el.querySelector('footer button').focus()
})
// Writes the values, then reloads so every part of the app reads the same snapshot.
function commit(values,message,point,aside=[],undone=false){
 try{studyBackup.apply(values)}
 catch(error){
  // The write is undone key by key and compared, so this says what was checked and not what was hoped.
  const differs=[...new Set((error.differs||[]).map(partName))],kept=point&&state.points?.find(p=>p.id===point)
  ui.sheet({title:differs.length?'Some data could not be put back':'Nothing was changed',kind:'ask',
   content:'<p>'+esc('The browser refused the write. '+(differs.length?'These parts differ from before: '+list(differs)+'. ':'Every record was compared, and your data is as it was. ')+error.message)+'</p>'+(differs.length?'<p>'+esc(kept?'The restore point of '+when(kept.at)+' holds all of it. Free some space in this browser, then restore it.':'The file you just saved holds all of it. Free some space in this browser, then import it.')+'</p>':''),
   actions:[{label:'Close'},...(differs.length&&kept?[{label:'Restore '+when(kept.at),primary:true,run:s=>{s.close();commit(studyBackup.prepare(kept.data),'Restored '+when(kept.at),point,setAside(kept.data))}}]:[])]})
  return false
 }
 files.keep(aside)
 sessionStorage.setItem('f11-restored',JSON.stringify({message,point,undone}))
 location.reload()
 return true
}
async function replaceAll(values,message,label,aside=[],undone=false){
 const kept=await protect(label,'study-before-restore-')
 if(!kept&&!(await fileIsSafe()))return showToast('Nothing was changed','info')
 commit(values,message,kept?state.points[0].id:null,aside,undone)
}

// The session on the clock, in words. null when nothing runs.
function runningNow(){
 const l=S.read(LIVE,null);if(!rowsIn(l?.segments).length)return null
 const now=S.session?.current?.(),last=l.segments.at(-1),task=todos.find(t=>String(t.id)===String(last.taskId))
 const code=S.subjects.get(last.subjectId)?.code||'Free study',sec=now?.countedSec??0
 const pause=l.plan?.length===1&&l.plan[0].step==='break'
 return{id:l.id,mine:now?.mine??true,pause,name:pause?'a break':(sec>0?ui.hours(sec)+' of ':'')+code+(task?', “'+task.task+'”':'')}
}
const runningHtml=(on,verb)=>on?'<div class="f11-running"><p><strong>'+esc(on.pause?'A break is running.':'A session is running: '+on.name+'.')+'</strong> '+esc(verb+' would end it.')+'</p>'+(on.pause?'':'<label class="f11-field">With '+esc(verb)+
 '<select class="fx-input" data-running>'+(on.mine&&S.session?.finish?'<option value="save">Finish it and keep its time</option>':'')+'<option value="keep">Keep it running</option><option value="drop">End it without saving its time</option></select></label>')+'</div>':''
// Carries the running session over a replace. Returns false when it could not be saved.
function carryRunning(values,choice){
 if(choice==='keep'){values[LIVE]=localStorage.getItem(LIVE);return true}
 // A copy made while this same session ran would put it back on the clock.
 if(choice&&jsonOf(values[LIVE])?.id===S.read(LIVE,null)?.id)values[LIVE]=null
 if(choice!=='save'||!S.read(LIVE,null))return true
 const r=S.session.finish({keep:true})
 if(!r?.ok)return false
 const rows=(r.ids||[]).map(id=>S.sessions.get(id)).filter(Boolean)
 if(!rows.length)return true
 // A file without a session log leaves the log here in place, and the time is already in it.
 if('study_sessions_v1'in values)values.study_sessions_v1=JSON.stringify([...(jsonOf(values.study_sessions_v1)||jsonOf(localStorage.getItem('study_sessions_v1'))||[]).filter(x=>!rows.some(y=>y.id===x.id)),...rows])
 if('analyticsState_v4'in values)values.analyticsState_v4=growDays(values.analyticsState_v4??'{}',rows)
 return true
}
const SYNCED='Devices that sync with this one get the same data.'
const setAside=data=>[...files.aside(data),...files.kept(data)]
function swap(sheet,read,message,label,aside=[]){
 const pick=sheet.body.querySelector('[data-running]')?.value||''
 sheet.close()
 let values
 try{values=read()}catch(error){return showToast('That copy could not be read: '+error.message,'error')}
 if(!carryRunning(values,pick))return ui.sheet({title:'Nothing was changed',kind:'ask',content:'<p>The running session could not be saved, so it is still on the clock. Finish it in Timer, then try again.</p>',actions:[{label:'Close'}]})
 replaceAll(values,message,label,aside)
}
function reviewImport(data,file='the file'){
 const values=studyBackup.prepare(data),found=survey(values),old=+data.version<6,made=new Date(data.exported)
 const aside=files.aside(data),left=aside.reduce((n,x)=>n+x.n,0),older=lacksLog(values)
 const came=found.kinds.filter(x=>x.came>0),n=Object.keys(found.add.out).length,differs=found.kinds.reduce((a,x)=>a+x.differs.length,0)
 const absent=old?[]:[...new Set(studyKeys.filter(k=>!Object.hasOwn(data.storage,k)&&localStorage.getItem(k)!==null).map(partName))]
 const added=()=>(came.length?'Added '+list(came.map(x=>ui.plural(x.came,x.kind[1],x.kind[2]))):'Missing records added')+(differs?'. '+(differs===1?'1 record that differs stays':differs+' records that differ stay')+' as here':'')
 ui.sheet({title:'Import a backup',kind:'sheet',
  content:'<dl class="f11-from"><dt>From</dt><dd>'+esc(file)+', made '+esc(isNaN(made.getTime())?String(data.exported):made.toLocaleString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}))+', version '+esc(data.version)+'</dd><dt>Into</dt><dd>This device. '+SYNCED+'</dd></dl>'+
   (left?'<div class="f11-running f11-aside"><p><strong>'+esc(list(aside.map(x=>ui.plural(x.n,x.one,x.many)))+(left===1?' in this file is':' in this file are')+' incomplete.')+'</strong> '+(left===1?'It is left out and kept':'They are left out and kept')+' in your next backup file. The rest of the file is used.</p></div>':'')+
   runningHtml(LIVE in values?runningNow():null,'Replace')+compare(found)+
   (older?'<p class="fx-note">This file is from before the session log. '+(old?'Its finished sessions that are not in your log are added to it.':'Replace builds a new log from its finished sessions, and Add missing adds the ones that are not in yours.')+'</p>':'')+
   '<p class="fx-note"><strong>Replace</strong> '+(old?'swaps only what this older file holds: '+esc(list([...new Set(Object.keys(values).map(partOrKind))]))+'. Everything else stays.':'makes this device match the file, settings included.'+(absent.length?' This file is from before these were kept, so they are removed or built again from it: '+esc(list(absent))+'.':''))+
   ' <strong>Add missing</strong> only adds records that are not here. It changes nothing you have, settings included, and leaves a running session alone.'+(n?'':' This file has nothing new to add.')+'</p><p class="fx-note">A restore point is saved first, and you can undo right after.</p>',
  actions:[{label:'Cancel'},
   {label:'Add missing',run:s=>{if(!n)return showToast('Nothing new to add','info');s.close();replaceAll(addMissing(studyBackup.prepare(data)).out,added(),'Before adding from a backup',aside)}},
   {label:'Replace',primary:true,run:s=>swap(s,()=>older?fillLog(studyBackup.prepare(data)):studyBackup.prepare(data),'Backup imported from '+file,'Before importing a backup',setAside(data))}]})
}
const partOrKind=key=>{const k=KINDS.find(x=>x[0]===key);return k?k[2]:partName(key).toLowerCase()}
function chooseFile(){
 const input=document.createElement('input')
 input.type='file';input.accept='.json,application/json';input.hidden=true;input.id='f11-file'
 document.getElementById('f11-file')?.remove()
 document.body.append(input)
 input.onchange=async()=>{
  const file=input.files[0];input.remove()
  if(!file)return
  try{reviewImport(JSON.parse(await file.text()),file.name)}
  catch(error){
   ui.sheet({title:'“'+file.name+'” could not be imported',kind:'ask',content:'<p>'+esc(error instanceof SyntaxError?'The file is damaged or is not a backup. It could not be read as JSON.':error.message+'.')+' Nothing was changed.</p><p>Use a .json backup from this app, version 4, 5 or 6.</p>',actions:[{label:'Close'}]})
  }
 }
 input.click()
}
function reviewPoint(id){
 const point=state.points?.find(p=>p.id===id);if(!point)return
 let found
 try{found=survey(studyBackup.prepare(point.data),false)}catch(error){return showToast('That restore point is damaged: '+error.message,'error')}
 ui.sheet({title:'Restore '+when(point.at)+'?',content:'<p>'+esc(point.label)+'. '+SYNCED+'</p>'+runningHtml(runningNow(),'Restore')+compare(found,'restore')+'<p class="fx-note">The current state is saved as a restore point first, and you can undo right after.</p>',
  actions:[{label:'Cancel'},{label:'Restore',primary:true,run:s=>swap(s,()=>studyBackup.prepare(point.data),'Restored '+when(point.at),'Before restoring '+when(point.at),setAside(point.data))}]})
}
const when=at=>{const d=new Date(at);return isNaN(d.getTime())?'no date':ui.date(localDate(d))+', '+d.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}
async function clearAll(){
 const on=runningNow(),mine=on&&!on.pause&&on.mine&&S.session?.finish,held=countKinds(studyBackup.payload().storage)
 const answer=ui.form({title:'Clear all data?',action:'Clear everything',danger:true,
  body:'This removes everything below and every setting from this device. Devices that sync with it lose the data too. Restore points on this device stay, and you can undo right after.',
  fields:[{name:'word',label:'Type DELETE to confirm',required:true,validate:x=>x==='DELETE'?'':'Type DELETE in capital letters'},{name:'file',label:'Also download a backup file first',type:'checkbox',value:true},
   ...(mine?[{name:'finish',label:'Finish the running session first ('+on.name+'), so the way back holds its time',type:'checkbox',value:true}]:[])]})
 const text=[...document.querySelectorAll('dialog[open] form>p:first-child')].at(-1)
 text?.insertAdjacentHTML('afterend',held.length?'<p class="f11-held">'+esc(held.map(([k,n])=>ui.plural(n,k[1],k[2])).join(', '))+(on&&!mine?'. '+esc(on.pause?'The break':'The session')+' on the clock ends':'')+'</p>':'<p class="f11-held">No study records are saved here.</p>')
 const v=await answer
 if(!v)return
 if(v.finish&&S.read(LIVE,null)&&!S.session.finish({keep:true}).ok)return showToast('The running session could not be saved, so nothing was cleared','error')
 const kept=await savePoint('Before clearing all data')
 try{if(v.file||!kept)save(studyBackup.payload(),'study-before-reset-'+today()+'.json')}
 catch(error){return showToast('The backup could not be made, so nothing was cleared: '+error.message,'error')}
 if(!kept&&!(await fileIsSafe()))return showToast('Nothing was cleared','info')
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
 state.asked??=await S.device.get('askDownload')||null
 state.firstSeen=await S.device.get('firstSeen')||0
 if(!state.firstSeen){state.firstSeen=Date.now();await S.device.set('firstSeen',state.firstSeen)}
 try{state.space=await navigator.storage?.estimate?.()||null;state.persisted=await navigator.storage?.persisted?.()??null}catch{}
 state.deviceReady=true
 if(hasData())await savePoint('Start of the day',true)
 schedule()
}

// ---------- Reset ----------

/** @type {[string,string,boolean][]} */
const RESETS=[
 ['look','Appearance: theme, accent, text size, density, motion, contrast',true],
 ['alerts','Reminders and sounds',true],
 ['work','Timer, schedule and task options',true],
 ['goals','Daily goals and rest days',false],
 ['target','Weekly target (follow the subjects again)',false],
 ['sections','Section order and hidden sections',false]]
function applyReset(v){
 const set=keys=>{for(const k of keys)settings[k]=DEFAULTS[k]}
 run('Settings reset: '+list(RESETS.filter(([k])=>v[k]).map(([,l])=>l.split(/[:(]/)[0].trim())),()=>{
  if(v.look){
   set(['themeMode','accentColor','fontSize','reducedMotion'])
   localStorage.setItem('theme',DEFAULTS.themeMode);localStorage.removeItem('fontSize');localStorage.removeItem('viewMode')
   write('accessibilitySettings_v5',{...read('accessibilitySettings_v5',{}),highContrastMode:false,reduceMotion:false,keyboardNavigationHints:true})
  }
  if(v.alerts){
   set(['notifyBlockStart','notifyBreaks','notifySounds','reminderBefore','autoDailyReview','blockAlerts'])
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
 })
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
function saveNav(next){
 const all=Object.values(next).flat()
 window.syncLayoutNav?.({order:all.map(x=>legacyKey(x.id)),hidden:all.filter(x=>x.off).map(x=>legacyKey(x.id))})
}
function writeNav(label,next){
 // The first change stores the usual order before it, so that two changes can be undone in any order.
 if(!read('v8_nav_prefs',null))saveNav(navState())
 run(label,()=>{saveNav(next);applyLayoutState()})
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
 writeNav(tellMove(S.featureName(id),index,rows.length),next)
}

// ---------- Page ----------

const bad=(key,here=true)=>state.errors[key]&&here?' aria-invalid="true" aria-describedby="f11-e-'+esc(key)+'"':''
const row=(key,label,control,{hint='',find='',id='f11-'+key,cls='',hintCls=''}={})=>'<div class="f11-row '+cls+'" data-row="'+key+'" data-find="'+esc((label+' '+find).toLowerCase())+'"><div class="f11-label"><label for="'+id+'">'+esc(label)+'</label>'+(hint?'<small'+(hintCls?' class="'+hintCls+'"':'')+'>'+esc(hint)+'</small>':'')+'</div><div class="f11-control">'+control+error(key)+'</div></div>'
const error=key=>state.errors[key]?'<small class="f11-error" role="alert" id="f11-e-'+esc(key)+'">'+esc(state.errors[key])+'</small>':''
const toggle=(key,on)=>'<input type="checkbox" role="switch" class="f11-switch" id="f11-'+key+'" data-k="on:'+key+'"'+(on?' checked':'')+'>'
const select=(key,options,value)=>'<select class="fx-input" id="f11-'+key+'" data-k="set:'+key+'">'+options.map(([v,l])=>'<option value="'+esc(v)+'"'+(String(v)===String(value)?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select>'
const number=(key,value,min,max,step,unitText)=>'<span class="f11-number"><input type="number" class="fx-input" id="f11-'+key+'" data-k="num:'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+esc(state.typed['num:'+key]??value)+'"'+bad(key)+'>'+(unitText?'<span>'+unitText+'</span>':'')+'</span>'
const seg=(key,items,value,label)=>'<div id="f11-'+key+'" tabindex="-1">'+kit.seg('seg-'+key,items.map(([id,l])=>({id,label:l})),value,label)+'</div>'
const button=(label,act,opts={})=>kit.button(label,{...opts,attrs:{'data-act':act,'data-k':'act:'+act,...opts.attrs}})
const group=(id,title,words,body,actions='')=>'<section class="fx-panel f11-group" id="f11-group-'+id+'" data-group="'+id+'" data-find="'+esc((title+' '+words).toLowerCase())+'"><header><h3 tabindex="-1">'+esc(title)+'</h3><div class="fx-actions">'+actions+'</div></header>'+body+'</section>'

function subjectRow(x,i){
 const k=f=>f+':'+x.id,open=state.expanded.has(x.id)
 const input=(f,label,value,type='text',extra='')=>'<label class="f11-cell '+f+'"><span>'+label+'</span><input class="fx-input" type="'+type+'" data-k="'+k(f)+'" data-col="'+f+'" aria-label="'+esc(x.code+' '+label.toLowerCase())+'"'+extra+bad(k(f))+' value="'+esc(state.typed[k(f)]??value)+'"></label>'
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
  '<div class="f11-addRow"><input class="fx-input" data-k="add:code" data-add="code" aria-label="New subject code" placeholder="New code, such as CSE205" maxlength="120" value="'+esc(state.add.code)+'"'+bad('add',!state.add.bad)+'><input class="fx-input" type="number" min="0" max="60" step="0.5" data-k="add:hours" data-add="hours" aria-label="New subject hours a week" placeholder="4 h" value="'+esc(state.add.hours)+'"'+bad('add',!!state.add.bad)+'>'+button('Add subject','add',{kind:'primary'})+'</div>'+error('add')+
  (state.pasteOpen&&rows.length?'<div class="f11-pasteBox">'+pasteHtml()+'</div>':'')+
  (archived.length?'<details data-key="archived"><summary>Archived ('+archived.length+')</summary><ul class="fx-list">'+archived.map(x=>'<li class="fx-row" data-ref="subject:'+esc(x.id)+'"><span class="f11-dot" style="--tone:'+esc(x.color)+'"></span><span class="grow title">'+esc(x.code+(x.name?' · '+x.name:''))+'</span>'+
   kit.button('Restore',{small:true,attrs:{'data-restore':x.id,'data-k':'restore:'+x.id}})+kit.button('Remove',{kind:'quiet',small:true,attrs:{'data-remove':x.id,'data-k':'remove:'+x.id}})+'</li>').join('')+'</ul></details>':'')+'</div>'
 return group('subjects','Subjects','curriculum courses',body,rows.length?button(state.pasteOpen?'Close paste box':'Paste a list','paste',{small:true}):'')
}
const TODAY_TIERS=['now','due','exam','cards','pace']
const FOCUS_METHODS={lobdell:'30/12/5',pomodoro:'25/0/5',deepwork:'50/0/10',ultradian:'90/0/20',sprint:'15/0/3'}
const FOCUS_NAMES={lobdell:'Lobdell',pomodoro:'Pomodoro',deepwork:'Deep work',ultradian:'Ultradian',sprint:'Sprint'}
const todayTiersHint=()=>{
 const on={now:true,due:true,exam:true,cards:true,pace:true,...settings.todayTiers}
 const n=TODAY_TIERS.filter(k=>on[k]).length
 return(n===TODAY_TIERS.length?'All 5 suggestion types on.':n?n+' of 5 suggestion types on.':'Suggestions are off.')+' Choose what Today shows and in what order.'
}
const streakMinHint=()=>{
 const min=+settings.streakMinMinutes||0
 return(min?min+' min a day.':'Uses your daily goal.')+' Choose what counts toward your streak in Today.'
}
function methodText(raw){
 if(raw==='open')return'Open-ended'
 const known=S.session?.methods?.().find(m=>m.id===raw)
 if(known)return known.name+' '+(raw.includes('/')?known.steps+', ':'')+known.total+' minutes'
 const steps=raw.split('/').filter(x=>+x),total=steps.reduce((n,x)=>n+ +x,0)
 const name=FOCUS_NAMES[Object.keys(FOCUS_METHODS).find(k=>FOCUS_METHODS[k]===raw)]||(steps.length>1?'Custom':'')
 return[name,steps.length>1?steps.join('/')+',':'',total+' minutes'].filter(Boolean).join(' ')
}
// The usual method, and the one that the Timer offers now when that is another.
const focusMethodText=()=>{
 const variant=localStorage.getItem('pomodoroVariant'),own=read('study_custom_timer',null),prefs=read('study_focus_prefs_v1',null)||{}
 const usual=String(S.session?.methods?.().find(m=>m.usual)?.id||settings.focusMethod||(variant==='custom'&&own?.work?[own.work,own.process||0,own.break||0].join('/'):FOCUS_METHODS[variant])||'30/12/5')
 const picked=prefs.pick?.day===today()&&prefs.pick.method,rules=Object.values(prefs.rules||{}),last=rules.length>3&&!rules.some(Boolean)&&prefs.last?.method,now=String(picked||last||usual)
 if(now===usual)return'New sessions use '+methodText(usual)+'.'
 return(picked?prefs.pick.once?'The next session uses ':'New sessions today use ':'New sessions use ')+methodText(now)+(picked?', picked on the Timer':', the same as your last one')+'. Your usual is '+methodText(usual)+'.'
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
// Opens the Timer's options with one control in focus.
function openFocusMethod(field='default'){
 S.open({feature:'timer'})
 setTimeout(()=>{
  const d=/** @type {HTMLDetailsElement|null} */(document.querySelector('[data-feature=F04] details[data-key="f04-options"]'))
  if(!d)return
  d.open=true
  d.scrollIntoView({block:'center',behavior:studyReduced()?'auto':'smooth'})
  const el=d.querySelector('[data-f04="'+field+'"]')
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
  (own?number('weeklyGoal',settings.weeklyGoal,1,100,1,'h')+button(sum?'Use '+hrs(sum)+' from subjects':'Use subject hours','usesum',{small:true,attrs:{disabled:!sum}}):'<strong class="f11-big'+(sum?'':' none')+'" id="f11-weeklyTarget">'+esc(sum?hrs(sum):'No target set')+'</strong>'+button(sum?'Set a different target':'Set a target','own',{small:true})),
  {hint:own?'Your own number. '+(sum?'Subjects add to '+hrs(sum)+'.':'No subject has hours yet.'):sum?'The sum of your subject hours. Daily goals are separate.':'Give your subjects hours a week, or set one target here. Daily goals are separate.',find:'weekly goal hours week total',id:own?'f11-weeklyGoal':'f11-weeklyTarget',cls:'focal'})
 const days=row('goals','Daily goals','<div class="f11-days">'+ORDER.map(d=>{const rest=S.isRest(d);return'<div class="f11-day'+(d===now?' today':'')+(rest?' rest':'')+'"><label for="f11-goal-'+d+'">'+WEEKDAYS[d].slice(0,3)+(d===now?'<em> today</em>':'')+'</label>'+
   (rest?'<span class="f11-restLabel">Rest</span>':'<input type="number" class="fx-input" id="f11-goal-'+d+'" data-k="goal:'+d+'" min="0" max="16" step="0.5" aria-label="'+WEEKDAYS[d]+' study hours" value="'+esc(state.typed['goal:'+d]??map[d])+'"'+bad('goals','goal:'+d in state.typed)+'>')+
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
  row('accentColor','Accent colour','<div class="f11-accents" id="f11-accentColor" tabindex="-1" role="group" aria-label="Accent colour">'+ACCENTS.map(([v,l,c])=>'<button type="button" data-accent="'+v+'" data-k="accent:'+v+'" style="--tone:'+c+'" aria-pressed="'+(accent===v)+'" aria-label="'+l+'" title="'+l+'"></button>').join('')+'</div>',{find:'color highlight mint blue green purple orange pink'})+
  row('fontSize','Text size',seg('fontSize',[['small','Small'],['medium','Medium'],['large','Large']],settings.fontSize||'medium','Text size'),{find:'font bigger smaller readability zoom'})+
  row('viewMode','Density',seg('viewMode',[['normal','Normal'],['compact','Compact']],currentViewMode,'Density'),{find:'view mode compact spacing'})+
  row('motion','Reduce motion',toggle('motion',!!(settings.reducedMotion||accessibilitySettings.reduceMotion)),{find:'animation animations movement'})+
  row('highContrastMode','High contrast',toggle('highContrastMode',accessibilitySettings.highContrastMode),{find:'visibility accessibility'})+
  row('keyboardNavigationHints','Screen reader focus announcements',toggle('keyboardNavigationHints',accessibilitySettings.keyboardNavigationHints),{hint:'Reads the focused control aloud. Takes effect after a reload.',find:'keyboard navigation hints accessibility'}))
}
function alertsHtml(){
 const permission='Notification'in window?Notification.permission:'unsupported',lead=settings.reminderBefore??5
 const time=new Date(),min=time.getHours()*60+time.getMinutes(),next=permission==='granted'?S.schedule?.reminderPlan?.(today())?.find(x=>x.min>min):null
 const text={granted:'Allowed. '+(next?'Next today: '+next.at+', '+next.title+' ('+next.body+').':'Nothing more is due today.'),denied:'Blocked, so no reminder can arrive. Change this in the browser’s site settings.',default:'Not allowed yet, so no reminder can arrive.',unsupported:'This browser has no notifications, so no reminder can arrive.'}[permission]
 return group('alerts','Reminders and sounds','notifications alerts',
  '<p class="fx-note f11-intro">'+(settings.blockAlerts==='all'?'Each switch works alone. When two of them fall on the same minute for one block, you get one alert, the more specific one. ':'')+'Reminders arrive while this app is open in the browser. When it is closed, or the computer sleeps, they do not.</p>'+
  row('permission','Notifications','<span class="f11-actionsLine">'+(permission==='default'?button('Allow','allow',{small:true}):'')+button('Send test','test',{small:true,attrs:{disabled:permission!=='granted'}})+'</span>',{hint:text,find:'permission test notification bell reminders',id:'f11-permission'})+
  row('blockAlerts','Alerts for each block',seg('blockAlerts',[['one','One'],['all','All']],settings.blockAlerts==='all'?'all':'one','Alerts for each block'),{hint:settings.blockAlerts==='all'?'Every reminder below that is on sends its own alert.':'You get the earliest reminder below that is on, and nothing more for that block. A break is announced when it starts.',find:'notifications fewer combine single quiet'})+
  row('notifyBlockStart','Block start reminders',toggle('notifyBlockStart',settings.notifyBlockStart),{hint:'At the minute a class, study block or exam starts.',find:'notification class schedule alert'})+
  row('reminderBefore','Remind before a block',number('reminderBefore',lead,0,30,5,'min'),{hint:+lead?'Once, '+ui.plural(+lead,'minute')+' before each block. 0 turns this off.':'Off. Enter 5 to 30 for one early reminder before each block.',find:'early notification lead time'})+
  row('notifyBreaks','Break reminders',toggle('notifyBreaks',settings.notifyBreaks),{hint:'At the minute a break in your schedule starts.',find:'notification rest'})+
  row('breakReminders','Class warnings',toggle('breakReminders',smartFeatures.breakReminders),{hint:'10 and 5 minutes before a class or block, and 5 minutes before it ends.',find:'enhanced notifications'})+
  row('adaptiveReminders','Break nudges while studying',toggle('adaptiveReminders',smartFeatures.adaptiveReminders),{hint:'A message in the app after 45, 90 and 120 minutes of study time in the day. It does not follow your schedule.',find:'adaptive break reminders smart'})+
  row('autoDailyReview','Daily review reminder',toggle('autoDailyReview',settings.autoDailyReview!==false),{hint:'A message in the app from 21:00, until the day has a review.',find:'evening reflect'})+
  row('notifySounds','Sound effects',toggle('notifySounds',settings.notifySounds),{hint:'A short sound with each notification.',find:'audio alert'})+
  row('timerSound','Timer sound','<span class="f11-actionsLine">'+select('timerSound',[['beep','Beep'],['chime','Chime'],['bell','Bell'],['none','None']],localStorage.getItem('timerSound')||'beep')+(S.replaced.has('F04')?button('Open in Timer','timerSound',{small:true,kind:'quiet'}):'')+'</span>',{hint:'Plays when a timer step ends. The Timer shows the same choice.',find:'audio beep chime bell mute'}))
}
// Flashcards keeps its own review settings, so this opens them there.
function reviewSettings(){
 S.open({feature:'srs'})
 setTimeout(()=>{const b=document.querySelector('[data-feature=F08] [data-settings]');if(b instanceof HTMLElement)b.click()},80)
}
function timerHtml(){
 return group('timer','Timer and schedule','focus pomodoro timetable week tasks',
  (S.replaced.has('F04')?row('focusMethod','Timer lengths',button('Open in Timer','focusMethod',{small:true}),{hint:focusMethodText()+' Timer lengths are set in Timer.',find:'focus method default length timer lobdell pomodoro break deep work ultradian sprint custom open ended session duration minutes',id:'f11-focusMethod'}):'')+
  row('weekStart','Week starts on',select('weekStart',[['monday','Monday'],['sunday','Sunday'],['saturday','Saturday']],settings.weekStart||'monday'),{find:'first day calendar'})+
  row('defaultBuffer','Empty buffer slots',select('defaultBuffer',[['','Ask every time'],['study','Study time'],['break','Break time'],['hobby','Free time']],settings.defaultBuffer||''),{find:'default buffer choice'})+
  row('autoHideCompleted','Hide finished blocks',toggle('autoHideCompleted',settings.autoHideCompleted),{find:'auto hide completed past blocks schedule'})+
  row('showTimeRemaining','Show time remaining',toggle('showTimeRemaining',settings.showTimeRemaining!==false),{find:'countdown current block'})+
  row('autoHideCompletedTasks','Collapse finished tasks',toggle('autoHideCompletedTasks',smartFeatures.autoHideCompleted),{hint:'When three or more are done.',find:'auto hide completed todos'})+
  row('haptics','Haptic feedback',toggle('haptics',localStorage.getItem('hapticsEnabled')!=='false'),{hint:'Vibration on phones.',find:'vibrate vibration'})+
  (S.replaced.has('F02')?row('planning','Hours the app may suggest study',kit.button('Open in Schedule',{small:true,attrs:{'data-open':'feature:schedule'}}),{find:'planning window planner',id:'f11-planning'}):'')+
  (S.replaced.has('F08')?row('reviews','Flashcard reviews',button('Open in Flashcards','reviews',{small:true}),{hint:'Timing, target recall, new cards a day and run order.',find:'flashcard review settings srs memory classic recall interval deck',id:'f11-reviews'}):'')+
  (S.replaced.has('F10')?row('logChecks','Log checks',button('Open in Logs','logChecks',{small:true}),{hint:'Missed planned blocks, overlapping sessions and unusually long sessions.',find:'log checks record missed overlap long session logs',id:'f11-logChecks'}):'')+
  row('tools','Tools','<span class="f11-actionsLine">'+button('Stopwatch','stopwatch',{small:true})+button('Export calendar','ics',{small:true})+button('Print schedule','print',{small:true})+'</span>',{find:'stopwatch ics calendar print timetable',id:'f11-tools',cls:'wide'}))
}
function termHtml(){
 const t=P.term.current(),others=P.term.all().filter(x=>x.id!==t?.id)
 const field=(f,label,type)=>'<label class="f11-field">'+label+'<input class="fx-input" type="'+type+'" data-k="term:'+f+'" id="f11-term-'+f+'" value="'+esc(state.typed['term:'+f]??t?.[f]??'')+'"'+bad('term:'+f)+'>'+error('term:'+f)+'</label>'
 let body='<div data-row="term" data-find="term semester dates start end holiday exam week follows"><div class="f11-fields">'+field('name','Term name','text')+field('start','First day','date')+field('end','Last day','date')+'</div>'
 if(!t)body+='<p class="fx-note">Without term dates, classes never stop. The term saves once all three are filled in.</p>'
 else{
  const left=P.term.weeksLeft(),days=daysLeft(t)
  body+='<p class="f11-stats">'+esc(ui.plural(left,'week')+' left · '+ui.plural(days,'study day')+' left')+'</p>'
  const h=(x,f,label,type)=>'<input class="fx-input" type="'+type+'" data-k="hol:'+x.id+':'+f+'" aria-label="'+esc(x.name+' '+label)+'" value="'+esc(state.typed['hol:'+x.id+':'+f]??x[f])+'"'+bad('hol:'+x.id+':'+f)+'>'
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
// The browser cannot tell whether the file was saved, so the student does.
const askHtml=()=>state.asked?'<div class="f11-reminder" data-row="asked" data-find="backup download saved" role="group" aria-label="Did the download save?"><p><strong>Did it save?</strong> '+esc(state.asked.name)+' started on '+esc(when(state.asked.at))+'. It counts as a backup once you say yes.</p><div class="fx-actions">'+button('Yes','saved',{small:true})+button('Not saved','notsaved',{small:true,kind:'quiet'})+'</div></div>':''
function dataHtml(){
 const used=space(),limit=5*1024*1024,estimate=state.space,full=used>limit*.8||estimate?.usage>estimate?.quota*.9
 const points=state.points
 const reminder=backup.due()&&!state.asked?'<div class="f11-reminder" role="status"><p>'+(state.lastDownload?'Your last saved backup was downloaded on '+esc(short(localDate(new Date(state.lastDownload))))+'.':'You have no saved backup yet.')+'</p><div class="fx-actions">'+button('Download now','download',{small:true,attrs:{'data-k':'download:now'}})+button('Later','later',{small:true,kind:'quiet'})+'</div></div>':''
 const body=reminder+
  row('download','Backup file',button('Download backup','download',{kind:'primary'}),{hint:state.lastDownload?'Last saved '+when(state.lastDownload)+'. One .json file with everything in this app.':'No saved backup from this device yet. One .json file with everything in this app.',find:'export save backup json file',id:'f11-download'})+askHtml()+
  row('import','Import a backup',button('Choose file','import'),{hint:'Choose a .json backup from this app, version 4, 5 or 6. You see what it changes on this device first, a restore point is saved, and you can undo.',find:'restore load upload json',id:'f11-import'})+
  row('points','Restore points',points===null||!state.deviceReady?'<span class="fx-note">Updating</span>':points.length?'<details data-key="points"><summary>'+ui.plural(points.length,'restore point')+'</summary><ul class="fx-list">'+points.map(p=>'<li class="fx-row"><span class="grow"><span class="title">'+esc(when(p.at))+'</span><span class="fx-meta">'+esc(p.label)+'</span></span>'+kit.button('Restore',{small:true,attrs:{'data-point':p.id,'data-k':'point:'+p.id}})+'</li>').join('')+'</ul></details>':'<span class="fx-note">None yet. If this browser blocks device storage, risky actions download a file first.</span>',
   {hint:'On this device only. Saved daily and before import, reset, rename, merge and clear. The last 10 stay.',find:'history undo recover version',id:'f11-points',cls:'wide'})+
  (estimate?.quota?row('storage','Storage',state.persisted===false?button('Ask to keep it','persist',{small:true}):'',{hint:Math.max(1,Math.round(used/1024))+' KB of about 5 MB used by this site'+(full?'. Space is low, so download a backup.':'.')+(state.persisted===true?' The browser will keep it.':state.persisted===false?' The browser may clear it when the device is short of space.':''),hintCls:full?'f11-warnHint':'',find:'space quota full persistent',id:'f11-storage',cls:state.persisted===false?'':'wide'}):'')+
  row('sync','Syncing','',{hint:'If two devices are offline, both keep the rows they create. Other edits follow the last save.',find:'sync devices offline conflict',id:'f11-sync',cls:'wide'})+
  (S.replaced.has('F12')?(()=>{const recent=read('study_recent_v1',[]),n=Array.isArray(recent)?recent.length:0;return row('learnPlaces','Learned places','<span class="f11-actionsLine">'+(n?button('Forget all','forgetPlaces',{small:true,kind:'quiet'}):'')+toggle('learnPlaces',settings.learnPlaces!==false)+'</span>',{hint:n?ui.plural(n,'recent place')+' learned for search ranking. Turn off to stop reordering.':'No recent places learned yet. Turn off to stop reordering search results.',find:'learned places recent search ranking forget clear history'})})():'')+
  row('report','Weekly report',button('Open report','report',{small:true}),{find:'summary progress',id:'f11-report'})+
  row('reset','Reset settings',button('Reset settings','reset'),{hint:'Choose which groups. Subjects, term and records stay.',find:'default restore factory',id:'f11-reset'})+
  row('clear','Clear all data',button('Clear all data','clear',{kind:'danger'}),{hint:'Removes everything from this device and from devices that sync with it.',find:'delete erase wipe reset everything',id:'f11-clear'})
 return group('data','Backup and data','export import restore storage reset clear',body)
}
const GROUPS=[['subjects','Subjects'],['targets','Study targets'],['look','Appearance'],['alerts','Reminders and sounds'],['timer','Timer and schedule'],['term','Term'],['data','Backup and data'],['sections','Sections']]

let drawn=''
/** @param {boolean} [arriving] */
function draw(arriving){
 if(!host)return
 const search='<div class="f11-search">'+icon('search')+'<input type="search" class="fx-input" data-k="search" aria-label="Find a setting" placeholder="Find a setting" autocomplete="off" value="'+esc(state.query)+'"><small role="status"></small></div>'
 const html=kit.head('Settings',{sub:'Changes save as you make them.',actionsHtml:button('Keyboard shortcuts','shortcuts',{kind:'quiet',small:true})})+search+
  '<div class="f11-layout"><nav class="f11-index" aria-label="Settings groups">'+GROUPS.map(([id,l])=>'<button type="button" data-go="'+id+'" data-k="go:'+id+'">'+l+'</button>').join('')+'</nav><div class="f11-main">'+
  cardHtml()+(backup.due()?'<p class="f11-nudge">'+kit.button('Backup reminder: see Backup and data',{kind:'quiet flush',small:true,attrs:{'data-go':'data','data-k':'nudge'}})+'</p>':'')+
  subjectsHtml()+targetsHtml()+appearanceHtml()+alertsHtml()+timerHtml()+termHtml()+dataHtml()+sectionsHtml()+
  '<p class="f11-none" hidden>No setting matches. Try “goal”, “backup” or “dark”.</p><i class="f11-end" aria-hidden="true"></i></div></div>'
 // Opening the section again keeps the page when nothing has changed.
 if(arriving&&html===drawn&&!host.dataset.stale){const box=/** @type {HTMLInputElement|null} */(host.querySelector('[data-k=search]'));if(box)box.value='';watchIndex();filter();return}
 if(kit.draw(host,html))drawn=html
 watchIndex()
 for(const el of host.querySelectorAll('.f11-subjects'))ui.reorder(el,{onMove:reorder})
 for(const el of host.querySelectorAll('.f11-sections'))ui.reorder(el,{onMove:(id,index)=>moveSection(el.dataset.tab,id,index)})
 filter()
 if(state.focus){
  const next=/** @type {HTMLButtonElement|null} */(host.querySelector('[data-k="'+CSS.escape(state.focus)+'"]'));state.focus=null
  // At the end of a list the arrow is off, so the focus stays on the row's handle.
  ;(next?.disabled?/** @type {HTMLElement|null} */(next.closest('[data-id]')?.querySelector('[data-handle]')):next)?.focus({preventScroll:!!next?.closest('.f11-sections')})
 }
}
// The index marks the group in view. A group picked in the index stays marked until the reader scrolls on.
let marked='subjects',bandWatch=null,endWatch=null,atEnd=false,wanted=null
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
 const id=marked=cur.id.replace('f11-group-','')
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
 // The observers read the layout once the page is on screen. Until then the last mark stays.
 for(const b of host.querySelectorAll('.f11-index button'))b.dataset.go===marked?b.setAttribute('aria-current','location'):b.removeAttribute('aria-current')
 if(!('IntersectionObserver' in window))return
 bandWatch=new IntersectionObserver(markIndex,{rootMargin:'0px 0px -70% 0px'})
 endWatch=new IntersectionObserver(([e])=>{atEnd=e.isIntersecting;markIndex()})
 for(const g of host.querySelectorAll('.f11-group'))bandWatch.observe(g)
 const end=host.querySelector('.f11-end');if(end)endWatch.observe(end)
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
const fail=(key,problem,value,field=key)=>{state.errors[key]=problem;state.typed[field]=value;schedule()}

// ---------- Search ----------

const ALIASES={color:'colour',colors:'colour',sound:'sound audio',password:'',notifications:'notification'}
function filter(){
 const words=ui.fold(state.query.trim()).split(/\s+/).filter(Boolean).map(w=>ALIASES[w]||w)
 const hit=el=>words.every(w=>ui.fold(el.dataset.find).includes(w))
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
// Opens the weekly target, the hours of one subject, or the goal of one day ('goal:3' is Wednesday), with the caret in it.
function focusTarget(subjectId){
 const day=/^goal:([0-6])$/.exec(String(subjectId??''))?.[1]
 if(day){
  focusSetting('goals')
  // A rest day has no goal to type, so its button takes the focus.
  const el=host.querySelector('[data-k="goal:'+day+'"]')||host.querySelector('[data-k="rest:'+day+'"]')
  if(el instanceof HTMLElement){el.focus({preventScroll:true});if(el instanceof HTMLInputElement)el.select()}
  return
 }
 const x=subjectId&&S.subjects.get(subjectId)
 if(!x||x.reserved||x.archived)return focusSetting('weeklyTarget')
 if(!visible())jump('settings')
 state.query='';draw()
 const el=host.querySelector('[data-k="'+CSS.escape('weeklyHours:'+x.id)+'"]');if(!(el instanceof HTMLInputElement))return
 el.scrollIntoView({block:'center',behavior:studyReduced()?'auto':'smooth'})
 el.focus({preventScroll:true});el.select()
 studyPulse(el.closest('.f11-subject'))
}
const MOVED={pomodoroDuration:'focusMethod',breakDuration:'focusMethod'}
function focusSetting(key){
 key=MOVED[key]||key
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

const RANGE={weeklyGoal:[1,100],reminderBefore:[0,30],studyHoursPerCredit:[.25,5]}
const LABEL={weeklyGoal:'Weekly target',reminderBefore:'Early reminder',studyHoursPerCredit:'Hours per credit',weekStart:'Week start',defaultBuffer:'Buffer choice',blockAlerts:'Alerts for each block',notifyBlockStart:'Block start reminders',notifyBreaks:'Break reminders',notifySounds:'Sound effects',autoHideCompleted:'Hide finished blocks',showTimeRemaining:'Time remaining',autoDailyReview:'Daily review reminder'}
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
 if(type==='set')return key==='timerSound'?sound(el.value):put(key,el.value,LABEL[key]+': '+el.selectedOptions[0].text)
 if(type==='num'){
  const[min,max]=RANGE[key]
  if(!bounded(el,min,max))return fail(key,'Use a number from '+min+' to '+max,el.value,'num:'+key)
  delete state.errors[key];delete state.typed['num:'+key]
  if(key==='weeklyGoal')return +el.value===+settings.weeklyGoal?schedule():useOwn(+el.value)
  if(+el.value===(settings[key]??(key==='studyHoursPerCredit'?1.5:DEFAULTS[key])))return schedule()
  return put(key,+el.value,LABEL[key]+': '+el.value+(key==='reminderBefore'?' minutes':' h'))
 }
 if(type==='goal'){
  if(!bounded(el,0,16))return fail('goals','Use a number from 0 to 16',el.value,'goal:'+key)
  delete state.errors.goals
  for(const d of ORDER)delete state.typed['goal:'+d]
  schedule()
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
  clear(k)
  const next=type==='name'?value||undefined:value===''?(type==='credits'?null:0):+value
  if((x[type]??(type==='weeklyHours'?0:type==='credits'?null:undefined))===next)return
  return run(x.code+' updated',()=>{S.subjects.update(key,{[type]:next,...(type==='weeklyHours'&&{targetSource:'student'})});syncTarget()})
 }
 if(type==='term')return termField(key,el.value)
 if(type==='hol'){const[id,f]=key.split(':');return holidayField(id,f,el.value.trim())}
 if(type==='newhol'||type==='newfol'){state.typed[el.dataset.k]=el.value;return}
 if(type==='show'){const[tab,id]=key.split(':');return showSection(tab,id,el.checked)}
 if(type==='factor'){
  if(bounded(el,.25,5))put('studyHoursPerCredit',+el.value,'Hours per credit: '+el.value+' h')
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
 focusMethod:()=>openFocusMethod(),
 timerSound:()=>openFocusMethod('tone'),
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
 download,saved:()=>answerSave(true),notsaved:()=>answerSave(false),import:chooseFile,later:()=>backup.later(),
 persist:()=>navigator.storage.persist().then(ok=>{state.persisted=ok;showToast(ok?'The browser will keep your data':'The browser declined. Keep a downloaded backup.',ok?'success':'info');schedule()}),
 reset:resetDialog,clear:clearAll
}
// The matching button of the next row, or of the row before. Without one, the control that adds a row.
function beside(b,fallback){
 const li=b.closest('li'),near=[li?.nextElementSibling,li?.previousElementSibling].map(x=>x?.querySelector('[data-unholiday],[data-unfollow],[data-unrun],[data-rmterm],[data-restore]')).find(Boolean)
 return near instanceof HTMLElement?near.dataset.k:fallback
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
 if(d.restore){state.focus='code:'+d.restore;return restore(d.restore)}
 if(d.remove)return remove(d.remove)
 if(d.unit){state.hold.number=d.unit;return refreshDraft()}
 if(d.same){const[key,yes]=d.same.split('|');state.hold[key]={...state.hold[key],same:yes==='1'};return refreshDraft()}
 if(d.step)return openStep(d.step)
 if(d.skipstep)return put('setup',{...settings.setup,skippedSteps:[...(settings.setup?.skippedSteps||[]),d.skipstep]},STEPS.find(([id])=>id===d.skipstep)[1]+' skipped')
 if(d.rest!=null)return setRest(+d.rest,!S.isRest(+d.rest))
 if(d.sg){
  const start=S.week().from,x=T.suggest(start).find(s=>s.key===d.key);if(!x)return draw()
  if(d.sg==='accept')return accept(x,start)
  if(d.sg==='later'){S.undo.run('Suggestion for '+codeFor(x.subjectId)+' hidden for today',()=>S.links.dismiss(x.key,{until:today()}));return draw()}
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
 if(d.weekclear)return run(codeFor(d.weekclear)+' uses its usual target this week',()=>T.clearWeek(S.week().from,d.weekclear))
 if(d.rule)return undoRule(d.rule)
 if(d.accent)return put('accentColor',d.accent,'Accent colour: '+(ACCENTS.find(a=>a[0]===d.accent)?.[1]||cap(d.accent)))
 for(const name of ['theme','fontSize','viewMode','blockAlerts']){
  const value=b.getAttribute('data-seg-'+name.toLowerCase());if(value===null)continue
  if(name==='theme')return theme(value)
  if(name==='fontSize')return textSize(value)
  if(name==='blockAlerts')return put('blockAlerts',value,value==='all'?'Every reminder sends its own alert':'One alert for each block')
  return run('Density: '+cap(value),()=>{currentViewMode=value;localStorage.setItem('viewMode',value);document.body.classList.toggle('compact-mode',value==='compact')})
 }
 if(d.unholiday){state.focus=beside(b,'newhol:name');return P.term.setHoliday(d.unholiday,null)}
 if(d.unfollow){state.focus=beside(b,'newfol:date');return run(short(d.unfollow)+' no longer follows another day',()=>P.term.setOverride(d.unfollow,{}))}
 if(d.unrun){const[date,blockId]=d.unrun.split('~');state.focus=beside(b,'newfol:date');return run('The extra class on '+short(date)+' was removed',()=>P.term.setOverride(date,{blockId}))}
 if(d.useterm){state.focus='term:name';return run(P.term.get(d.useterm).name+' is the current term',()=>P.term.use(d.useterm))}
 if(d.rmterm)return removeTerm(d.rmterm)
 if(d.point)return reviewPoint(d.point)
 if(d.up||d.down){
  const[tab,id]=(d.up||d.down).split(':'),i=navState()[tab].findIndex(x=>x.id===id)
  state.focus=b.dataset.k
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
 if(e.key==='Escape'&&el.dataset.col==='code'&&'code:'+el.closest('[data-id]').dataset.id in state.typed){
  e.preventDefault()
  return putBack(el.closest('[data-id]').dataset.id)
 }
 if(e.key!=='Enter'||el.type==='checkbox')return
 e.preventDefault()
 if(el.dataset.add)return addSubjectRow()
 const col=el.dataset.col
 if(col){
  // Enter moves to the same field in the next row.
  // A value that cannot be used keeps the caret, so it can be corrected.
  if(el.type==='number'&&el.value!==''&&!bounded(el,0,+el.max))return change(el)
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
window.toggleSmartFeature=(key,enabled)=>feature(key,!!enabled,({adaptiveReminders:'Break nudges',breakReminders:'Class warnings',autoHideCompleted:'Collapse finished tasks'}[key]||'Smart option')+(enabled?' on':' off'))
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
 readSubject,
 needed:()=>!live().length&&!settings.setup?.skipped,
 open:()=>focusSetting(live().length?'next':'setup'),
 focusTarget:id=>{if(!visible())jump('settings');setTimeout(()=>focusTarget(id))},
 goal:goalPopover
}

// ---------- Commands ----------

const FIND=[['subjects','Subjects','courses add rename merge colour'],['weeklyTarget','Weekly target','goal hours week'],['goals','Daily goals','rest day study hours'],['theme','Theme','dark light system mode'],['accentColor','Accent colour','color highlight'],['fontSize','Text size','font'],['viewMode','Density','compact view'],['motion','Reduce motion','animations'],['highContrastMode','High contrast','accessibility'],
 ['permission','Notifications','reminders alerts bell permission test'],['blockAlerts','Alerts for each block','notifications fewer one single'],['notifyBlockStart','Block start reminders','notification'],['reminderBefore','Remind before a block','early'],['notifyBreaks','Break reminders','notification'],['autoDailyReview','Daily review reminder','evening'],['timerSound','Timer sound','audio beep chime'],['notifySounds','Sound effects','audio'],['weekStart','Week starts on','first day'],['defaultBuffer','Empty buffer slots','buffer'],['autoHideCompleted','Hide finished blocks','completed past'],['showTimeRemaining','Show time remaining','countdown'],['haptics','Haptic feedback','vibration'],
 ['term','Term dates and holidays','semester exam week'],['download','Download backup','export'],['import','Import a backup','restore json file'],['points','Restore points','recover'],['reset','Reset settings','default'],['clear','Clear all data','delete erase'],['sections-plan','Section order','hide show navigation layout']]
if(S.replaced.has('F01'))FIND.push(['streakMin','Streak minimum','streak minimum minutes rule day counts today'],['todayTiers','Today tiers','today tiers order suggestions priority'])
if(S.replaced.has('F04'))FIND.push(['focusMethod','Timer lengths','focus method default length lobdell pomodoro break length duration'])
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
S.on(['settings_v4','study_focus_prefs_v1','study_custom_timer','pomodoroVariant','study_term_v1','study_week_targets_v1','study_recent_v1','sectionLayout_v1','v8_nav_prefs','smartFeatures_v5','accessibilitySettings_v5','hapticsEnabled','timerSound','theme','viewMode','fontSize','study_links_v1','study_sessions_v1','exams_v1','todosState_v4','attendanceState_v1','marksState_v1','scheduleState_v4','studypro_v7_srs','quickNotes_v1'],schedule)
S.onRefresh(['settings_v4','smartFeatures_v5','accessibilitySettings_v5','hapticsEnabled','timerSound','theme','viewMode','fontSize','sectionLayout_v1'],keys=>{
 if(keys.includes('sectionLayout_v1')){
  const layout=read('sectionLayout_v1',null)
  // The navigation keeps its own list. When only that one is stored, it is read back and not replaced.
  S.quietly(()=>{if(!layout&&read('v8_nav_prefs',null))window.v8Nav?.load();else window.syncLayoutNav?.(layout||{order:[],hidden:[]});applyLayoutState()})
 }
 // Undo can take a key away, so memory is rebuilt from storage and not merged.
 const saved=keys.includes('settings_v4')&&read('settings_v4',null)
 if(saved)settings={...structuredClone(settingDefaults),dailyGoalByDay:settings.dailyGoalByDay,...saved}
 // A target that follows the subjects can come back from Undo with an older sum.
 if(saved)syncTarget()
 applyPrefs()
 S.quietly(()=>{hideCompleted=!!settings.autoHideCompleted;try{renderSchedule();renderTodos();initializeNotifications()}catch{}})
 schedule()
})
document.addEventListener('studyview',e=>{
 if(/** @type {CustomEvent} */(e).detail!=='settings'){closePage();return}
 state.query='';marked='subjects';draw(true)
})
// Stored settings are in memory only once the page has loaded.
addEventListener('load',()=>{syncTarget();applyPrefs();loadDevice();if(!visible())ui.prepare(()=>{if(!drawn)draw()})})
S.tick(()=>{if(state.deviceReady&&hasData())savePoint('Start of the day',true)})
const after=jsonOf(sessionStorage.getItem('f11-restored'))
if(after){
 sessionStorage.removeItem('f11-restored')
 let then=null
 // The way back is the restore point from before. Records added or changed since would go with it, so then the preview asks first.
 const back=async()=>{
  const point=(state.points=await S.device.get('points')||[]).find(p=>p.id===after.point)
  if(!point)return showToast('The restore point for this is no longer on this device','warning')
  if(survey(then,false).kinds.some(x=>!['learned places','daily study totals'].includes(x.kind[2])&&x.gone.length+x.changed.length+x.fresh.length))return reviewPoint(point.id)
  replaceAll(studyBackup.prepare(point.data),'Undone · '+after.message,'Before undoing: '+after.message,setAside(point.data),true)
 }
 addEventListener('load',()=>setTimeout(()=>{
  then={...Object.fromEntries(studyKeys.map(k=>[k,null])),...studyBackup.payload().storage}
  // Ctrl+Z takes this step back too. A second press after that does not repeat it.
  const undo=/** @type {any} */(S.undo)
  if(after.point&&!after.undone&&undo.add)undo.add(after.message,back,after.message)
  else showToast(after.message,'success',after.point?{label:'Undo',fn:back}:undefined)
 },600))
}
draw()
})()
