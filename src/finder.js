// Navigation, search and capture. One input finds any record, runs any command and saves any typed line.
;(()=>{
/** @type {any} */
const S=Study
/** @type {any} */
const W=window
const P=S.planner,ui=S.ui,esc=ui.esc,C=S.capture
const RECENT='study_recent_v1',DRAFT='f12-draft'
const $=id=>/** @type {any} */(document.getElementById(id))
// Case and accents never decide a match.
const tight=t=>ui.fold(t).replace(/[^a-z0-9]/g,'')
const plain=t=>ui.fold(t).trim().replace(/\s+/g,' ')
const short=t=>{const x=String(t??'').trim().replace(/\s+/g,' ');return'"'+(x.length>42?x.slice(0,40)+'…':x)+'"'}
const mac=/Mac|iPhone|iPad/.test(navigator.platform)
const length=m=>m%60||m<60?(m>=60?Math.floor(m/60)+' h ':'')+m%60+' min':m/60+' h'
const activeSub=()=>document.body.dataset.activeSub||'today'
const attempt=(fn,fallback)=>{try{return fn()}catch(error){console.warn('[Study] search part failed',error);return fallback}}

// ---------- Sections ----------

const SECTIONS=[
 {id:'today',key:'t',icon:'panels-top-left',about:'Your day in one place',names:['home']},
 {id:'schedule',key:'s',icon:'calendar-days',about:'Classes and study blocks',names:['timetable','week']},
 {id:'todos',key:'k',icon:'list-checks',about:'Assignments and to-dos',names:['tasks','todo','todos']},
 {id:'timer',key:'i',icon:'timer',about:'Focus sessions and breaks',names:['focus timer']},
 {id:'exams',key:'e',icon:'graduation-cap',about:'Dates, topics and results',names:['exam']},
 {id:'attendance',key:'a',icon:'calendar-check',about:'Classes attended and missed',names:[]},
 {id:'marks',key:'m',icon:'chart-column',about:'Marks, TGPA and CGPA',names:['mark','gpa','cgpa','tgpa','grades']},
 {id:'srs',key:'c',icon:'layers',about:'Cards and reviews',names:['srs','cards','flashcard']},
 {id:'analytics',key:'n',icon:'activity',about:'Progress, pace and deadlines',names:['insights','stats','progress']},
 {id:'logs',key:'l',icon:'notebook-pen',about:'Study sessions, notes and reviews',names:['history']},
 {id:'settings',key:'o',icon:'settings',about:'Subjects, goals, reminders and backup',names:['preferences','options','more']}
]
const sectionOf=id=>SECTIONS.find(x=>x.id===id)
const nameOf=id=>S.featureName(id)
const isHidden=id=>!!W.v8Nav?.prefs.off[id]
const sectionNames=x=>[plain(nameOf(x.id)),x.id,...x.names]
function goTo(id){
 if(isHidden(id))v8.visit=id
 jump(id)
}

// ---------- Recent places ----------

const learning=()=>S.settings.get('learnPlaces')!==false
let recents=/** @type {any} */(null),recentsAt=-1
const recent=()=>{if(recentsAt!==S.version()){recentsAt=S.version();const list=S.read(RECENT,[]);recents=new Map((Array.isArray(list)?list:[]).map(x=>[x.id,x]))}return recents}
function touch(kind,ref){
 if(!learning())return
 const id=kind+':'+ref,old=recent().get(id),list=[{id,kind,ref:String(ref),count:(old?.count||0)+1,lastUsed:Date.now()},...[...recent().values()].filter(x=>x.id!==id)]
 // With no storage left, the place is simply not learned.
 try{S.quietly(()=>S.write(RECENT,list.sort((a,b)=>b.lastUsed-a.lastUsed).slice(0,60)))}catch{}
}
const weight=id=>{const x=learning()&&recent().get(id);return x?x.count/(1+(Date.now()-x.lastUsed)/864e5/14):0}
const forget=(id,name)=>S.undo.run((name?short(name):'One place')+' left the recent places',()=>S.write(RECENT,S.read(RECENT,[]).filter(x=>x.id!==id)))
const forgetAll=()=>S.undo.run(ui.plural(recent().size,'learned place')+' cleared',()=>S.write(RECENT,[]))

// ---------- Reading a line ----------

const KINDS={task:['Task','Add task','circle-check'],block:['Class','Add class','calendar-days'],exam:['Exam','Add exam','graduation-cap'],log:['Log','Log time','clock-3'],card:['Card','Add card','layers'],attendance:['Attendance','Mark','calendar-check'],note:['Note','Add note','notebook-pen'],start:['Session','Start','play']}
const kindList=()=>Object.keys(KINDS).filter(k=>k==='attendance'?S.attendance:k==='exam'?C.savers.exam:k!=='start')
const PREFIX=/^(?:todo:?|task:|log(?:ged)?|studied|revised|card|note:?|(?:add\s+)?exam:?|class:|mark)\s+/i
const MARKS={present:'present',attended:'present',absent:'absent',missed:'absent',bunked:'absent',duty:'duty','duty leave':'duty',od:'duty',cancelled:'cancelled',canceled:'cancelled'}
const MARKED={present:'present',absent:'absent',duty:'on duty leave',cancelled:'cancelled'}
const has=(r,type)=>r.chips.some(c=>c.type===type)
const codeLike=/\b([a-z]{2,6}\s?\d{3}[a-z]?)\b/i

function attendanceReading(raw,forced){
 const w=Object.keys(MARKS).sort((a,b)=>b.length-a.length).join('|')
 const a=new RegExp('^(?:mark\\s+)?('+w+')\\s+(.+)$','i').exec(raw),b=a?null:new RegExp('^(?:mark\\s+)?(.+?)\\s+(present|absent|duty|duty leave|cancelled)$','i').exec(raw)
 if(!a&&!b&&!forced)return null
 const type=a||b?MARKS[(a?a[1]:b[2]).toLowerCase()]:'present',text=a?a[2]:b?b[1]:raw.replace(PREFIX,'')
 const r=C.read(text,{context:'task'})[0],subject=r&&C.value(r,'subject')
 if(!r||!forced&&(!subject||r.title.replace(/\b(lecture|class|lab|practical|tutorial)\b/gi,'').trim()))return null
 const day=C.value(r,'date')||localDate(),code=S.subjects.get(subject)?.code
 const out={...r,kind:'attendance',type,day,title:'',problem:''}
 if(!subject)return{...out,problem:r.chips.find(c=>c.type==='subject')?.why||'Add a subject'}
 const classes=attempt(()=>S.attendance.day(day),[]).filter(c=>S.subjects.resolve(String(attendanceState.subjects.find(x=>x.id===c.courseId)?.name||c.name||'').split(':')[0]).id===subject)
 const free=classes.find(c=>!c.mark&&!c.ignored&&!c.suspended),done=classes.find(c=>c.mark),when=day===localDate()?'today':ui.date(day)
 if(!free)return{...out,problem:done?code+' is already marked '+MARKED[done.mark.type]+' '+when:'No class for '+code+' '+when}
 return{...out,courseId:free.courseId,detail:code+' '+({L:'lecture',P:'practical',T:'tutorial'}[free.kind]||'class')+', '+when+(free.time?' '+free.time:'')}
}
function noteReading(raw){
 const text=raw.replace(/^note:?\s+/i,''),r=C.read(text,{context:'task'})[0],chip=r?.chips.find(c=>c.type==='subject'&&c.state==='sure')
 return{kind:'note',text,title:text,chips:chip?[chip]:[],problem:text.trim()?'':'Write the note',first:false}
}
function examReading(raw){
 const text=raw.replace(/^(?:add\s+)?exam:?\s+/i,''),r=C.read(text,{context:'exam'})[0]
 return r&&{...r,named:text!==raw}
}
// Command words such as "add task" are not part of the title.
const TASK_WORDS=/^(?:(?:add|new|create)\s+(?:a\s+)?(?:task|todo)|todo:?|task:)\s+(?=\S)/i,TASK_MARK=/^(?:todo|task):\s*/i
// Without a name, a plain line keeps its whole text as the title. After "todo:", or with a marker such as !high or due fri, the name is still missing.
function taskReading(raw,/** @type {boolean} */told=TASK_MARK.test(raw)||TASK_WORDS.test(raw)){
 const text=raw.replace(TASK_MARK.test(raw)?TASK_MARK:TASK_WORDS,''),r=C.read(text,{context:'task'})[0]
 if(!r)return told?{kind:'task',text:raw,title:'',chips:[],problem:'Add a task name'}:r
 if(!r.title&&(told||r.chips.some(c=>/^(?:!|due\b)/i.test(text.slice(c.from,c.to)))))return{...r,problem:r.problem||'Add a task name'}
 return!r.title||/^\d+$/.test(r.title)?{...r,title:text,problem:r.chips.find(c=>c.state==='unclear')?.why||''}:r
}
// A line without "|" is the question, so the answer is the part still to ask for.
function cardReading(raw,bare){
 if(/^card(\s|$)/i.test(raw)||(bare.match(/\|/g)||[]).length>1)return C.read('card '+bare.replace(/^card$/i,''))[0]
 const pair=C.read(bare,{context:'card'})[0];if(pair)return pair
 const r=C.read(bare,{context:'task'})[0]
 return r&&{...r,kind:'card',front:r.title,back:'',missing:r.title?'answer':'question',problem:r.title?'Add an answer':'Add a question'}
}
/** @param {string} raw @param {string} kind @returns {any} */
function readAs(raw,kind){
 if(kind==='attendance')return attendanceReading(raw,true)
 if(kind==='note')return noteReading(raw)
 const bare=raw.replace(PREFIX,'')
 if(kind==='exam')return examReading(bare)
 if(kind==='card')return cardReading(raw,bare)
 if(kind==='task')return taskReading(bare,TASK_MARK.test(raw)||TASK_WORDS.test(raw))
 return C.read(bare,{context:kind})[0]
}
// In "cse205 ete add task notes" the last words name the exam, because a command starts its line.
const NAMED_TASK=/\b(?:add|new|create)\s+(?:a\s+)?(?:task|todo)\b/i
// Every natural reading of a line. The first one marked "sure" may lead the list.
function readings(raw){
 const out=[],put=(r,sure)=>{if(r&&!out.some(x=>x.kind===r.kind))out.push({...r,sure:!!sure})}
 const list=C.read(raw.replace(/^(?:studied|revised)\s+(?=.*\d)/i,'log ')),lead=list[0]
 if(['log','card'].includes(lead?.kind)||/^todo\s/i.test(raw)||TASK_MARK.test(raw)){put(lead?.kind==='task'?taskReading(raw):lead,true);return out}
 if(/^note:?\s+\S/i.test(raw)){put(noteReading(raw),true);return out}
 if(S.attendance)put(attendanceReading(raw),true)
 // A line that opens with a start word means that session, and so does a length. A date or time after the word makes it a task.
 const start=list.find(r=>r.kind==='start'),go=/^(?:start|focus|study)\s/i.test(raw)
 if(start)put(start,start.minutes!=null||start.problem||go&&start===lead)
 if(C.savers.exam){
  const r=examReading(raw)
  if(r&&(r.named||has(r,'type')||/\b(exam|test|quiz|viva)\b/i.test(r.title))&&(has(r,'subject')||has(r,'date')))put(r,C.value(r,'subject')&&has(r,'type')&&(NAMED_TASK.test(r.title)&&!TASK_WORDS.test(raw)||!r.problem&&!r.title&&!has(r,'priority')&&!has(r,'repeat')))
 }
 const block=C.read(raw,{context:'block'})[0]
 if(block&&C.value(block,'time')?.end&&(has(block,'subject')||has(block,'type')))put(block,!block.problem&&C.value(block,'subject')&&(!block.title||has(block,'type'))&&!has(block,'priority'))
 const later=!start&&go&&lead?.kind==='task'&&has(lead,'subject')&&(has(lead,'date')||has(lead,'time'))
 put(later&&lead.title?lead:taskReading(raw),later)
 return out
}

// F12 saves notes and attendance marks. Other kinds go to the feature that owns them.
C.savers.note??=r=>{
 let id
 const subject=S.subjects.get(C.value(r,'subject')),u=S.undo.run(short(r.title)+' saved as a note',()=>{
  id=Math.max(Date.now(),...quickNotes.map(n=>+n.id+1||0))
  quickNotes.unshift({id,text:r.title.slice(0,2000),subject:subject?.code||'General',createdAt:new Date().toISOString(),...(subject&&{subjectId:subject.id})})
  saveQuickNotes()
 })
 try{renderSubjectNotes()}catch{}
 return{...u,result:{kind:'note',ids:[id]}}
}
C.savers.attendance??=r=>{
 if(r.day!==localDate()){S.open({feature:'attendance',date:r.day});return{ok:true,moved:true,result:{kind:'course',ids:[]}}}
 S.attendance.mark(r.courseId,null,r.type)
 return{ok:true,result:{kind:'course',ids:[r.courseId]}}
}

// ---------- What a line saves by default ----------

const LISTS=[['study','Study'],['other','Other']],PRIORITIES=['Low','Medium','High','Urgent']
const TYPE_WORDS=[['Class','class'],['Lab','lab'],['Tutorial','tutorial'],['Study','study'],['Revision','revision'],['Break','break']]
const longDate=k=>ui.date(k,{weekday:'short',day:'numeric',month:'short',...(k.slice(0,4)!==localDate().slice(0,4)&&{year:'numeric'})})
// Parts the line leaves out, with the value each one gets on saving.
function defaults(r){
 const out=[],put=(type,text,more={})=>out.push({type,text,value:null,from:-1,to:-1,state:'assumed',def:true,...more}),subject=C.value(r,'subject'),repeat=C.value(r,'repeat')
 if(r.kind==='task'){
  const next=repeat&&Array.from({length:7},(_,i)=>P.addDays(localDate(),i)).find(k=>repeat.days.includes(S.parseDay(k).getDay())),due=next||has(r,'time')&&localDate()
  if(!has(r,'date'))put('date',due?longDate(due):'No date',{value:due||''})
  if(!has(r,'priority'))put('priority','Medium priority',{value:'medium'})
  if(!has(r,'subject'))put('subject','No subject')
  const list=state.list||(subject?'study':'other');put('list',LISTS.find(x=>x[0]===list)[1]+' list',{value:list,def:!state.list})
 }
 if(r.kind==='exam'){if(!has(r,'date'))put('date','Add a date',{need:true});if(!has(r,'subject'))put('subject','Add a subject',{need:true})}
 if(r.kind==='block'){if(!has(r,'date')&&!repeat)put('date','Today',{value:localDate()});if(!has(r,'type'))put('type','Class')}
 if(r.kind==='log'&&!has(r,'date'))put('date','Today',{value:localDate()})
 if(['log','note','block'].includes(r.kind)&&!has(r,'subject'))put('subject','No subject')
 if(r.kind==='card'&&!r.missing&&!has(r,'subject'))put('subject','No subject')
 return out
}
// A repeat needs a first date, so "no date" beside it still gets one.
const honest=r=>r.kind==='task'&&C.value(r,'repeat')&&C.value(r,'date')===''?{...r,chips:r.chips.filter(c=>c.type!=='date'),title:r.title}:r
// Known subjects nearest to an unknown name.
function nearest(text,n=3){
 const t=tight(text),far=(a,b)=>{let row=[...b].map((_,i)=>i+1);row.unshift(0);[...a].forEach((x,i)=>{const next=[i+1];[...b].forEach((y,j)=>next.push(Math.min(next[j]+1,row[j+1]+1,row[j]+(x===y?0:1))));row=next});return row[b.length]}
 return S.subjects.list().map(x=>({x,at:Math.min(...[x.code,x.name,...(x.aliases||[])].filter(Boolean).map(v=>{const k=tight(v);return k.startsWith(t)||t.startsWith(k)?0:far(t,k)/Math.max(t.length,k.length)}))})).sort((a,b)=>a.at-b.at).slice(0,n).map(o=>o.x)
}

// ---------- Commands ----------

// Whole phrases that name a command whose own words lack them.
const ALSO={'f03-archive':['archive','archive hub','old tasks'],'setting-import':['restore','restore a backup'],'setting-points':['restore points','undo a restore'],'marks-paste':['import marks'],'setting-focusMethod':['pomodoro length','break length','focus method','study length','session length','timer length']}
const wordsOf=c=>[...(Array.isArray(c.words)?c.words.map(plain):plain(c.words).split(' ').filter(Boolean)),...(ALSO[c.id]||[])]
const phrases=c=>[plain(c.title),...(Array.isArray(c.words)?c.words.map(plain):[]),...(ALSO[c.id]||[])]
const hoursIn=t=>{const m=/^(\d+(?:\.\d+)?)\s*(h|hr|hrs|hours?|m|min|mins)?$/i.exec(String(t).trim());return m?+m[1]/(/^m/i.test(m[2]||'')?60:1):NaN}
const goalProblem=t=>!t?'':Number.isFinite(hoursIn(t))&&hoursIn(t)>=.25&&hoursIn(t)<=16?'':'Use 15 min to 16 h, such as 5h'
function setGoal(text){
 if(!text)return S.setup?.goal?S.setup.goal(document.activeElement):window.editDeskGoal()
 const day=new Date().getDay(),hours=hoursIn(text)
 S.undo.run('Today’s goal is '+length(Math.round(hours*60)),()=>{
  settings.dailyGoalByDay={...settings.dailyGoalByDay,[day]:hours}
  if(Array.isArray(settings.goalPins)&&!settings.goalPins.map(Number).includes(day))settings.goalPins=[...settings.goalPins,day]
  if(settings.restDays?.map(Number).includes(day))settings.restDays=settings.restDays.filter(d=>+d!==day)
  S.write('settings_v4',settings)
  S.quietly(()=>{updateSettingsUI();window.v8Render?.()})
 })
}
const MODES=[['light','Light','sun'],['dark','Dark','moon'],['auto','System','settings-2']]
const modeOf=t=>MODES.find(([v,l])=>[v,l.toLowerCase()].includes(plain(t)))?.[0]
const setMode=mode=>S.undo.run('Theme set to '+MODES.find(m=>m[0]===mode)[1],()=>chooseMode(mode))
const deckOf=t=>{const r=S.subjects.resolve(t);return r.subject||S.subjects.get(C.value(C.read(t,{context:'task'})[0]||{chips:[]},'subject'))}
// The exam that a result belongs to is the latest one that has taken place.
const resultExam=t=>{const id=t&&deckOf(t)?.id;return attempt(()=>S.records.exam.list().filter(x=>x.date&&ui.daysTo(x.date)<=0&&(!t||S.subjects.byCode(x.subject)?.id===id)),[]).sort((a,b)=>b.date.localeCompare(a.date))[0]}
const pastHidden=()=>typeof hideCompleted!=='undefined'&&!!hideCompleted
/** @type {any[]} */
const OWN=[
 {id:'goal',title:'Set today’s goal',words:['goal','daily goal'],args:'5h',icon:'target',problem:goalProblem,preview:t=>t?length(Math.round(hoursIn(t)*60))+' for today':'Type a length, such as goal 5h',run:setGoal},
 {id:'theme',title:'Change the theme',words:['theme','appearance'],args:'light, dark or system',icon:'moon',problem:t=>t&&!modeOf(t)?'Use light, dark or system':'',preview:t=>t?MODES.find(m=>m[0]===modeOf(t))[1]:'Now '+MODES.find(m=>m[0]===preferredMode())?.[1],run:t=>t?setMode(modeOf(t)):themeMenu(visibleAnchor('colorSwitch'))},
 {id:'arrange',title:'Arrange sections',words:['hide section','show section','reorder sections'],icon:'settings-2',preview:()=>'Order, hide or show sections',run:()=>arrange()},
 {id:'lines',title:'What you can type',words:['typing help','examples','syntax','quick capture','capture help'],icon:'notebook-pen',preview:()=>'Words for subjects, dates, priority and more',run:()=>lineHelp()},
 {id:'notes',title:'Notes',words:['notes','quick notes','my notes'],icon:'notebook-pen',preview:()=>ui.plural(quickNotes.length,'note')+' in Logs',run:()=>openLogs('notes')},
 {id:'distractions',title:'Distractions',words:['distractions','distraction log'],icon:'activity',preview:()=>'Opens in Logs',run:()=>openLogs('distractions')},
 {id:'apps',title:'Open another app',words:['apps','hub','trackers','trackers hub'],icon:'layout-grid',problem:()=>appsButton()?'':'The other apps are not on this page',preview:()=>'Opens the Apps menu',run:()=>appsButton()?.click()},
 {id:'help',title:'Keyboard shortcuts',words:['shortcuts','help','keys'],icon:'keyboard',preview:()=>'Every key that works now',run:()=>help()},
 {id:'suggest',title:'Start the top suggestion',words:['suggested','what next'],icon:'zap',preview:()=>window.v8?._currentTop||'',run:()=>v8StartNow()},
 {id:'deck',title:'Open a flashcard deck',words:['deck'],args:'subject',icon:'layers',problem:t=>t&&!deckOf(t)?'No subject matches '+t:'',preview:t=>t?deckOf(t).code:'Type a subject, such as deck cse205',run:t=>t?v7OpenDeck(deckOf(t).code):goTo('srs')},
 ...(S.marks?.openEntry?[{id:'result',title:'Enter an exam result',words:['result','score'],args:'subject',icon:'graduation-cap',problem:t=>resultExam(t)?'':'No past exam'+(t?' for '+(deckOf(t)?.code||t):''),preview:t=>{const x=resultExam(t);return x?S.records.exam.title(x)+' · '+ui.date(x.date):''},run:t=>{const x=resultExam(t);if(x){goTo('marks');S.marks.openEntry(x.id)}}}]:[]),
 {id:'deadline',title:'Add a deadline',words:['deadline','due date'],icon:'alarm-clock',preview:()=>'Shows in Analytics and on Today',run:()=>{goTo('analytics');window.v7AddDeadline?S.replaced.has('F09')?window.v7AddDeadline():$('deadlineLabel')?.focus():0}},
 {id:'subject',title:'Add a subject',words:['new subject','new course'],args:'code',icon:'plus',preview:t=>t?t.toUpperCase():'Name, code and weekly hours',run:t=>ui.addSubject(t?t.toUpperCase():'')},
 {id:'past',title:'Show or hide finished blocks',words:['completed blocks','past blocks','hide past'],icon:'check',preview:()=>pastHidden()?'Hidden now':'Shown now',run:()=>{goTo('schedule');toggleCompletedBlocks()}},
 {id:'day',title:'Show today in Schedule',words:['reset day','jump to today'],icon:'calendar-days',preview:()=>ui.date(localDate()),run:()=>{S.schedule?S.open({feature:'schedule',date:localDate()}):(goTo('schedule'),switchDay(getCurrentDayKey()))}},
 {id:'reminders',title:'Reminders',words:['notifications','alerts','bell','notification bell'],icon:'bell',preview:()=>reminderState().short,run:()=>reminders(visibleAnchor('studyCommands'))},
 {id:'backup',title:'Download a backup',words:['export data','backup','export'],icon:'folder-open',preview:()=>'Saves one file with everything',run:()=>(window.studyExportData||window.exportData)()},
 {id:'undo',title:'Undo the last change',words:['undo'],icon:'arrow-right',problem:()=>S.undo.list().length?'':'Nothing to undo',preview:()=>S.undo.list()[0]?.label||'',run:()=>S.undo.last()},
 {id:'learn',title:'Learned places',words:['learn places','recent places'],icon:'sparkles',preview:()=>learning()?'On. Turn off to stop reordering':'Off. Turn on to list recent places',run:()=>S.settings.set('learnPlaces',!learning(),learning()?'Learned places off':'Learned places on')},
 {id:'forget',title:'Forget all learned places',words:['clear recent'],icon:'x',problem:()=>recent().size?'':'Nothing is learned yet',preview:()=>ui.plural(recent().size,'place'),run:forgetAll}
]
for(const c of OWN)S.commands.register({...c,id:'f12-'+c.id})
const appsButton=()=>/** @type {HTMLElement|undefined} */([...document.querySelectorAll('#utilities .hn-injected')].find(b=>/^Apps/.test(b.getAttribute('aria-label')||'')&&b.getClientRects().length))
function openLogs(kind){
 S.open({feature:'logs'})
 setTimeout(()=>{const b=/** @type {HTMLElement|null} */(document.querySelector('[data-feature=F10] [data-kind="'+kind+'"]'));b?.click();/** @type {HTMLElement|null} */(document.querySelector('[data-feature=F10] [data-kind="'+kind+'"]'))?.focus()},80)
}

// An older command shows only while nothing newer does its job.
const NEWER={dailyreview:'daily-review',shortcuts:'f12-help',subjects:'setting-subjects',focus:'focus-open',addtodo:'f12-help',starttimer:'focus-start',lobdell:'focus-start',export:'f12-backup',hideCompleted:'f12-past',resetDay:'f12-day'}
const SPARE=/^(f11-|f08-typed$|dynamic\d)/
function commands(){
 const list=S.commands.list(),seen=new Set(list.map(c=>tight(c.title)))
 for(const c of commandPaletteCommands){
  if(sectionOf(c.id)||SPARE.test(c.id)||NEWER[c.id]&&S.commands.get(NEWER[c.id])||seen.has(tight(c.title)))continue
  seen.add(tight(c.title))
  list.push({id:c.id,title:c.title,words:plain(c.desc),preview:()=>c.desc,run:()=>c.run?c.run():oldRun(c.id)})
 }
 return list
}
const isSetting=c=>c.id.startsWith('setting-')
/** @type {any[]} */
const ICONS=[[/^setting-/,'settings-2'],[/^focus-|^start/,'play'],[/card|review|srs/,'layers'],[/exam/,'graduation-cap'],[/^f06/,'calendar-check'],[/^f03/,'list-checks'],[/log|daily|weekly/,'notebook-pen'],[/marks/,'chart-column'],[/plan|block|calendar/,'calendar-days']]
const commandIcon=c=>c.icon&&/^[a-z0-9-]+$/.test(c.icon)?c.icon:(ICONS.find(([re])=>re.test(c.id))||[0,'command'])[1]
// Where a command acts, for those that do not say it themselves.
const PLACE=[[/^focus-(pause|finish)/,'The running session'],[/^focus-open/,'Fills the screen'],[/^focus-distract/,'Adds to the log in Logs'],[/^focus-/,'Opens in Timer'],...[['f01','today'],['f02','schedule'],['f03','todos'],['f05','exams'],['f06','attendance'],['marks','marks'],['f08','srs'],['f09','analytics'],['f10','logs'],['f11','settings'],['setting','settings']].map(([id,sub])=>[new RegExp('^'+id+'-'),'Opens in '+nameOf(sub)])]
const placeOf=c=>/** @type {any} */(PLACE.find(([re])=>/** @type {RegExp} */(re).test(c.id)))?.[1]||''
// "goal 5h" is the goal command with "5h" as its argument.
// "take a 5 minute break" names its length in the middle.
const BREAK=/^(?:(?:take|start|have) )?(?:an? )?(\d{1,3}) ?(?:m|mins?|minutes?) break$/
function argument(c,q,raw){
 if(!c.args)return null
 const middle=c.id==='focus-break'&&BREAK.exec(q);if(middle)return middle[1]
 const name=[plain(c.title),...wordsOf(c)].sort((a,b)=>b.length-a.length).find(n=>q.startsWith(n+' '))
 return name?raw.normalize('NFC').trim().replace(/\s+/g,' ').slice(name.length+1).trim():null
}

// ---------- Rows ----------

// A log that runs past midnight says when it ends.
function pastMidnight(r){
 const t=C.value(r,'time');if(!t||!r.minutes)return''
 const end=P.mins(t.start)+r.minutes
 return end>1440?t.start+' to '+P.clock(end%1440)+' the next day':''
}
/** @param {any} r */
function captureRow(r,raw){
 r=honest(r)
 const[,verb,iconName]=KINDS[r.kind],code=S.subjects.get(C.value(r,'subject'))?.code
 const at=raw.indexOf(r.text),missing=r.missing==='unknown-subject'?r.unknown:!code&&!has(r,'subject')&&codeLike.exec(r.kind==='card'?r.text:r.title||'')?.[1]
 const defs=defaults(r).filter(c=>!(missing&&c.type==='subject')),ask=['answer','question','subject'].includes(r.missing)?r.missing:''
 const bare=r.kind==='start'&&!code&&!missing&&!has(r,'subject')
 const title=bare?'Free study'+(r.minutes?', '+length(r.minutes):''):r.kind==='start'?code||'Session':r.kind==='log'?(r.title||code||'Study time'):r.kind==='card'?r.front||'New card':r.kind==='attendance'?r.detail||code||'Attendance':r.kind==='exam'?[code,r.chips.find(c=>c.type==='type')?.text,r.title].filter(Boolean).join(' ')||'New exam':r.title||code||'New '+KINDS[r.kind][0].toLowerCase()
 const problem=ask==='answer'?'Add an answer':ask==='question'?'Add a question':ask==='subject'?'Pick a subject for the card':r.problem||(r.kind==='exam'&&!C.value(r,'subject')?'Add a subject':'')
 return{id:'add:'+r.kind,group:'Add',kind:'capture',reading:r,icon:iconName,title,problem:problem.startsWith('Unknown subject')&&missing?'':problem,blocked:!!problem,
  detail:r.kind==='card'?r.back||'':r.kind==='log'?pastMidnight(r):'',missing,ask,defs,sum:defs.filter(c=>!c.need).map(c=>c.text).join(', '),
  verb:bare?'Start':r.kind==='start'&&r.minutes?'Start '+length(r.minutes):r.kind==='log'&&r.minutes?'Log '+length(r.minutes):r.kind==='attendance'?r.day===localDate()?'Mark '+MARKED[r.type]:'Open day':verb,
  chips:r.kind==='attendance'?r.chips.filter(c=>c.type==='subject'):r.chips,
  setText:next=>setText((raw.slice(0,Math.max(0,at))+next+raw.slice(Math.max(0,at)+r.text.length)).replace(/ {2,}/g,' ').trim()),
  run:()=>save(r)}
}
const recordRow=h=>{
 const def=S.records[h.kind]
 return{id:h.kind+':'+h.id,group:'Records',kind:'record',ref:{kind:h.kind,id:h.id},icon:{subject:'book-open',task:'circle-check',exam:'graduation-cap',deadline:'alarm-clock',note:'notebook-pen',card:'layers',course:'calendar-check',mark:'chart-column',term:'chart-column',topic:'list-checks',session:'clock-3',block:'calendar-days'}[h.kind]||'book-open',title:h.title,tag:def.label+(plain(nameOf(def.feature)).startsWith(plain(def.label))?'':' in '+nameOf(def.feature)),detail:h.detail===def.label?'':h.detail,more:true,verb:'Open',run:()=>S.open({kind:h.kind,id:h.id})}
}
const hitOf=(kind,x)=>{const d=S.records[kind];return{kind,id:x.id,title:String(d.title(x)??''),detail:d.detail(x),date:d.date?.(x)||''}}
const sectionRow=x=>({id:'section:'+x.id,group:'Sections',kind:'section',icon:x.icon,title:nameOf(x.id),detail:isHidden(x.id)?'Hidden. Opens for this visit':x.about,verb:'Open',keys:'g '+x.key,hidden:isHidden(x.id)&&x.id,more:isHidden(x.id)||recent().has('section:'+x.id),run:()=>{touch('section',x.id);goTo(x.id)}})
function commandRow(c,args=''){
 const problem=attempt(()=>c.problem?.(args),'This cannot run now')||''
 return{id:'command:'+c.id,group:isSetting(c)?'Settings':'Actions',kind:'command',icon:commandIcon(c),title:c.title,problem,blocked:!!problem,detail:problem?'':attempt(()=>c.preview?.(args),'')||placeOf(c),verb:isSetting(c)?'Open':'Run',more:recent().has('command:'+c.id),
  run:()=>{touch('command',c.id);return c.run(args)}}
}
const recordKinds=()=>Object.keys(S.records).filter(k=>S.records[k].search!==false)
const byWeight=list=>list.map((x,i)=>[x,i]).sort((a,b)=>weight(b[0].id)-weight(a[0].id)||a[1]-b[1]).map(x=>x[0])

function emptyRows(){
 const seen=new Set(),all=commands(),recentRows=learning()?[...recent().values()].sort((a,b)=>b.lastUsed-a.lastUsed).map(x=>attempt(()=>{
  if(x.kind==='section')return sectionOf(x.ref)&&sectionRow(sectionOf(x.ref))
  if(x.kind==='command'){const c=all.find(c=>c.id===x.ref);return c&&commandRow(c)}
  const record=S.records[x.kind]&&S.record(x.kind,x.ref);return record&&recordRow(hitOf(x.kind,record))
 })).filter(Boolean).slice(0,5):[]
 for(const r of recentRows){r.group='Recent';r.more=true;seen.add(r.id)}
 return[...recentRows,...SECTIONS.map(sectionRow).filter(r=>!seen.has(r.id)),...byWeight(all.filter(c=>!isSetting(c)).map(c=>commandRow(c)).filter(r=>!seen.has(r.id)))]
}
const near=h=>h.date?Math.abs(ui.daysTo(h.date)):1e6
/** @param {string} text @param {string} [forced] @returns {any[]} */
function rowsFor(text,forced=''){
 const raw=String(text??'').trim(),q=plain(raw)
 if(!q)return emptyRows()
 const adds=attempt(()=>readings(raw),[]),task=attempt(()=>readAs(raw,'task'),null)||{kind:'task',text:raw,title:raw,chips:[]}
 const picked=forced&&attempt(()=>readAs(raw,forced),null)
 const hits=recordKinds().flatMap(kind=>attempt(()=>S.search(raw,{limit:kind==='session'?3:30,kinds:[kind]}),[])).sort((a,b)=>b.score-a.score||near(a)-near(b))
 const start=adds.find(r=>r.kind==='start'),named=attempt(()=>S.subjects.resolve(raw),{match:'none'})
 const subjectId=['exact','alias'].includes(named.match)?named.id:start&&!start.minutes&&!start.problem?C.value(start,'subject'):null
 const subject=subjectId&&S.record('subject',subjectId)
 if(subject&&!hits.some(h=>h.kind==='subject'&&h.id===subjectId))hits.unshift({...hitOf('subject',subject),score:99})
 const records=hits.map(recordRow),recordAt=(kind,id)=>records.find(r=>r.id===kind+':'+id)

 const words=q.split(' '),matches=t=>words.every(w=>plain(t).split(/[ :]/).some(x=>x.startsWith(w)))
 const list=commands(),sections=SECTIONS.filter(x=>matches(sectionNames(x).join(' ')+' go to open')||q.length>1&&sectionNames(x).some(n=>n.startsWith(q.replace(/^(?:go to|open) /,'')))),sectionRows=sections.map(sectionRow)
 const hasAdd=kind=>adds.some(r=>r.kind===kind&&r.sure)
 const found=list.flatMap(c=>{
  if(plain(c.title)!==q&&(c.id==='f08-card'&&hasAdd('card')||c.id==='f05-exam'&&hasAdd('exam')))return[]
  const args=argument(c,q,raw)
  if(args!=null)return[{c,args,row:commandRow(c,args)}]
  return matches(c.title+' '+wordsOf(c).join(' '))?[{c,args:'',row:commandRow(c)}]:[]
 })

 // The order below depends only on the text and the records. Use never changes it.
 const pick=()=>{
  if(picked)return captureRow(picked,raw)
  // The full title of a command is never a line to save, such as "Log time".
  const exact=found.filter(f=>!f.args&&phrases(f.c).includes(q)),leading=()=>(exact.find(f=>!isSetting(f.c))||exact[0]).row
  const sure=adds.find(r=>r.sure)
  if(sure)return exact.some(f=>plain(f.c.title)===q)?leading():captureRow(sure,raw)
  const short=q.replace(/^(?:go to|open) /,''),exactSection=SECTIONS.find(x=>sectionNames(x).includes(short))
  if(exactSection)return sectionRows.find(r=>r.id==='section:'+exactSection.id)||sectionRow(exactSection)
  const withArgs=found.find(f=>f.args&&f.c.problem&&!f.row.blocked);if(withArgs)return withArgs.row
  const only=exact.length?exact:found.filter(f=>!f.args&&!isSetting(f.c)&&wordsOf(f.c).includes(q))
  if(exact.length)return leading()
  if(subject)return recordAt('subject',subjectId)
  const same=hits.filter(h=>tight(h.title)&&tight(h.title)===tight(raw)).sort((a,b)=>near(a)-near(b));if(same.length)return recordAt(same[0].kind,same[0].id)
  if(only.length===1)return only[0].row
  if(['date','repeat','priority','time','length'].some(k=>has(task,k)))return null
  const begins=hits.filter(h=>h.kind!=='session'&&plain(h.title).startsWith(q)).sort((a,b)=>near(a)-near(b)||a.title.localeCompare(b.title));if(begins.length)return recordAt(begins[0].kind,begins[0].id)
  if(q.length>1){
   const s=SECTIONS.find(x=>sectionNames(x).some(n=>n.startsWith(short)));if(s)return sectionRows.find(r=>r.id==='section:'+s.id)||sectionRow(s)
   const c=q.length>2&&found.find(f=>plain(f.c.title).startsWith(q));if(c)return c.row
  }
  return null
 }
 const first=attempt(pick,null),taskRow={...captureRow(task,raw),last:true}
 if(!first&&!records.length&&!sectionRows.length&&!found.length&&adds.every(r=>r.kind==='task'))return[{...taskRow,group:''}]
 const top=first||{...taskRow,last:false},out=[{...top,group:''}],used=new Set([top.id])
 const add=(list,limit)=>{
  const rest=list.filter(r=>!used.has(r.id)),shown=state.all||rest.length<=limit+1?rest:rest.slice(0,limit)
  for(const r of shown){used.add(r.id);out.push(r)}
  if(rest.length>shown.length)out.push({id:'all:'+rest[0].group,group:rest[0].group,kind:'all',icon:'chevron-down',title:'Show '+(rest.length-shown.length)+' more',detail:'',verb:'Show',stay:true,run:()=>{state.all=true;draw()}})
 }
 const others=adds.filter(r=>r.kind!=='task').map(r=>captureRow(r,raw))
 add(others,6);add(byWeight(records),7);add(byWeight(sectionRows),5)
 add(byWeight(found.filter(f=>!isSetting(f.c)).map(f=>f.row)),5);add(byWeight(found.filter(f=>isSetting(f.c)).map(f=>f.row)),4)
 if(!used.has('add:task'))out.push({...taskRow,group:'Last'})
 return out
}

// ---------- The input ----------

const dialog=/** @type {HTMLDialogElement} */($('commandOverlay')),input=/** @type {HTMLInputElement} */($('commandInput')),results=$('commandResults')
const panel=dialog.querySelector('.command-palette'),state=/** @type {any} */({rows:[],at:0,all:false,forced:'',actions:null,note:'',list:''})
const isOpen=()=>dialog.open
panel.querySelector('.command-input-wrapper').insertAdjacentHTML('afterbegin',icon('search'))
panel.insertAdjacentHTML('beforeend','<span class="st-say f12-live" role="status"></span>')
panel.querySelector('.command-input-wrapper').insertAdjacentHTML('beforeend','<button type="button" class="f12-close" data-f12="close">Close</button>')
results.insertAdjacentHTML('beforebegin','<div class="f12-kinds" role="group" aria-label="Add as" hidden></div>')
const kindBar=/** @type {HTMLElement} */(panel.querySelector('.f12-kinds'))
results.setAttribute('role','grid');results.setAttribute('aria-label','Results')
for(const[k,v]of Object.entries({role:'combobox','aria-label':'Search study','aria-expanded':'true','aria-haspopup':'grid','aria-controls':'commandResults','aria-autocomplete':'list'}))input.setAttribute(k,v)
const say=text=>{state.note=text;const el=panel.querySelector('.f12-note');if(el)el.textContent=text}

// Reads a change aloud from inside the dialog, where the rest of the page is silent.
const tell=text=>{const el=panel.querySelector('.f12-live');if(el){el.textContent='';setTimeout(()=>{el.textContent=text},60)}}
const caps=key=>key.split(/[+ ]/).filter(Boolean).map(k=>'<kbd>'+esc(k==='Mod'?mac?'⌘':'Ctrl':k==='Alt'?mac?'⌥':'Alt':{ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Escape:'Esc'}[k]||(k.length===1?k.toUpperCase():k))+'</kbd>').join('')
const capsOf=key=>key===' '?'<kbd>Space</kbd>':caps(key)
function rowHtml(r,i){
 const on=i===state.at,own=r.kind==='capture'&&(r.chips.length||r.missing||r.ask||r.reading.offer||r.defs.some(c=>c.need)),chips=own||r.defs?.length
 return'<div class="command-item f12-row'+(on?' selected':'')+(r.blocked?' blocked':'')+(r.last?' last':'')+(r.danger?' danger':'')+'" role="row" id="studyCommand'+i+'" data-index="'+i+'" data-row="'+esc(r.id)+'" aria-selected="'+on+'"'+((r.blocked||r.disabled)&&!chips?' aria-disabled="true"':'')+'>'+
  '<span class="f12-icon" role="gridcell">'+(r.letter?'<kbd>'+esc(r.letter)+'</kbd>':icon(r.icon||'arrow-right'))+'</span>'+
  '<span class="f12-text" role="gridcell"><span class="command-item-title">'+esc(r.title)+'</span>'+(r.problem?'<span class="f12-why">'+esc(r.problem)+'</span>':r.detail||r.tag?'<span class="command-item-desc">'+esc([r.tag,r.detail].filter(Boolean).join(' · '))+'</span>':'')+(r.sum?'<span class="command-item-desc f12-sum">'+esc(r.sum)+'</span>':'')+'</span>'+
  (chips?'<span class="f12-chips'+(own?'':' f12-onlyDefs')+'" role="gridcell" data-chips="'+i+'"></span>':'')+
  '<span class="f12-verb" role="gridcell"'+(r.blocked&&own?' aria-disabled="true"':'')+'>'+(r.keys?'<span class="f12-keys">'+caps(r.keys)+'</span>':'')+esc(r.verb||'')+'</span>'+
  (r.more?'<span role="gridcell" class="f12-moreCell"><button type="button" class="f12-more" data-f12="more" tabindex="-1" aria-label="Actions for '+esc(r.title)+'">'+icon('chevron-right')+'</button></span>':'')+'</div>'
}
const PART={subject:'Subject',date:'Date',time:'Time',length:'Length',repeat:'Repeat',priority:'Priority',type:'Type',room:'Room',list:'List'}
function drawChips(host,r){
 const list=[...r.chips,...r.defs],done=(text,said)=>{r.setText(text);input.focus();if(said)tell(said)}
 ui.chips(host,{...r.reading,chips:list},{onChange:text=>done(text)})
 for(const b of host.querySelectorAll('[data-chip]')){
  const c=list[b.dataset.chip];if(!c.def&&c.type!=='list')continue
  b.parentElement.classList.add('f12-def');b.parentElement.classList.toggle('need',!!c.need)
  b.setAttribute('aria-label',PART[c.type]+': '+c.text+(c.need?'':c.def?', set by default':'')+'. Change')
 }
 // Dates, subjects, priorities, types and lists open a menu that also holds the empty choice.
 const shared=host.onclick
 host.onclick=e=>{const b=e.target.closest('[data-chip]'),c=b&&list[b.dataset.chip];if(c&&['date','subject','priority','type','list'].includes(c.type)&&!c.options&&!(c.type==='type'&&r.reading.kind!=='block'))chipMenu(b,c,r,done);else shared(e)}
 if(r.missing){
  const known=r.reading.missing==='unknown-subject'
  host.insertAdjacentHTML('beforeend',(known?nearest(r.missing).map(x=>'<button type="button" class="st-chip st-offer" data-f12="use" data-code="'+esc(x.code)+'">Use '+esc(x.code)+'</button>').join(''):'')+
   '<span class="st-chip st-read unclear"><button type="button" data-f12="pick">'+(known?'Pick a subject':'No subject')+'</button></span><button type="button" class="st-chip st-offer" data-f12="create">Create '+esc(r.missing.toUpperCase())+'</button>'+
   (r.reading.kind==='start'?'<button type="button" class="st-chip st-offer" data-f12="free">Start free study</button>':known&&r.reading.kind==='log'?'<button type="button" class="st-chip st-offer" data-f12="other">Log as Other</button>':''))
 }
 if(r.ask==='subject')host.insertAdjacentHTML('beforeend','<button type="button" class="st-chip st-offer" data-f12="pick">Pick a subject</button>')
 else if(r.ask)host.insertAdjacentHTML('beforeend','<span class="f12-ask"><input type="text" class="fx-input" data-ask="'+r.ask+'" autocomplete="off" placeholder="'+(r.ask==='answer'?'Answer':'Question')+'" aria-label="'+(r.ask==='answer'?'Answer to '+esc(short(r.reading.front)):'Question')+'"><button type="button" class="fx-btn small" data-f12="ask">'+(r.ask==='answer'?'Add card':'Next')+'</button></span>')
}
// The words of a choice take the place of the old ones, or join the end of the line.
function chipMenu(anchor,c,r,done){
 const t=r.reading.text,old=c.from<0?'':t.slice(c.from,c.to),part=PART[c.type],kind=r.reading.kind
 // The text of a line that held only this word stays, as a title.
 const put=(words,said)=>done(c.from<0?t+' '+words:(t.slice(0,c.from)+words+t.slice(c.to)).trim()||'"'+old+'"',part+': '+said)
 const now=on=>on?'Current':'',menu=list=>ui.menu(anchor,list,part)
 if(c.type==='list')return menu(LISTS.map(([id,label])=>({label:label+' list',detail:now(c.value===id),run:()=>{state.list=id;draw();input.focus();tell('List: '+label)}})))
 if(c.type==='priority')return menu(PRIORITIES.map(p=>({label:p,detail:now(plain(c.value)===plain(p)),run:()=>put('!'+p.toLowerCase(),p)})))
 if(c.type==='type')return menu(TYPE_WORDS.map(([l,w])=>({label:l,detail:now(plain(c.text)===w),run:()=>put(w,l)})))
 if(c.type==='subject')return menu([kind!=='exam'&&{label:'No subject',detail:now(c.def),run:()=>c.from<0?input.focus():kind==='card'?fillCard(r,'subject','Other'):put('','No subject')},
  ...S.subjects.list().map(x=>({label:x.code+(x.name?' · '+x.name:''),detail:now(c.value===x.id),run:()=>kind==='card'?fillCard(r,'subject',x.code):put(x.code,x.code)}))])
 const past=kind==='log',day=n=>P.addDays(localDate(),n),at=c.value===undefined?null:c.value
 menu([kind==='task'&&!has(r.reading,'repeat')&&{label:'No date',detail:now(at===''),run:()=>put('no date','No date')},
  ...[0,1,2,3,4,5,6].map(n=>{const k=day(past?-n:n),word=n?n===1?past?'yesterday':'tomorrow':past?k:ui.fold(S.parseDay(k).toLocaleDateString('en-GB',{weekday:'short'})):'today';return{label:n>1?longDate(k):word[0].toUpperCase()+word.slice(1),detail:now(at===k)||(n>1?'':longDate(k)),run:()=>put(word,longDate(k))}}),
  {label:'Pick a date…',run:()=>ui.popover(anchor,(el,close)=>{
   const field=document.createElement('input');field.type='date';field.className='fx-input';field.setAttribute('aria-label','Date');if(at)field.value=at
   if(past)field.max=localDate();else field.min=localDate()
   const go=()=>{if(field.value&&field.validity.valid){close(false);put(field.value,longDate(field.value))}}
   const b=document.createElement('button');b.type='button';b.className='fx-btn small';b.textContent='Use this date';b.onclick=go
   el.classList.add('f12-date');el.append(field,b);field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}}
  },{label:'Date'})}])
}
// A card line is written again in full, so the next missing part is clear.
function fillCard(r,what,text){
 const x=r.reading,parts={subject:S.subjects.get(C.value(x,'subject'))?.code||x.unknown||'Other',question:x.front||'',answer:x.back||'',[what]:text.replace(/\|/g,'/').trim()}
 setText('card '+parts.subject+' | '+parts.question+(parts.question?' | '+parts.answer:''))
 input.focus()
}
const askField=()=>/** @type {HTMLInputElement|null} */(results.querySelector('.selected [data-ask]'))
function answerAsk(field,r){
 const what=field.dataset.ask,text=field.value.trim()
 if(!text){say(what==='answer'?'Type the answer':'Type the question');field.focus();return}
 fillCard(r,what,text)
 const next=askField();if(next)next.focus();else run(state.rows[0])
}
const chipButtons=()=>/** @type {HTMLElement[]} */([...results.querySelectorAll('.selected .f12-chips :is(button,input)')].filter(b=>b.getClientRects().length))
function draw(){
 if(!isOpen())return
 if(state.actions)state.rows=state.actions.rows
 else state.rows=rowsFor(input.value,state.forced)
 state.at=Math.max(0,Math.min(state.at,state.rows.length-1))
 const labels={Last:'Or',Add:'Add'};let group='',html=state.actions?'<div class="f12-back"><button type="button" class="fx-btn quiet small" data-f12="back">Back</button><strong>'+esc(state.actions.title)+'</strong></div>':'',open=false
 state.rows.forEach((r,i)=>{
  if(i===0||(r.group||'')!==group){group=r.group||'';html+=(open?'</div>':'')+'<div role="rowgroup"'+(group?' aria-label="'+esc(labels[group]||group)+'"':'')+'>'+(group?'<div class="command-group-label" aria-hidden="true">'+esc(labels[group]||group)+'</div>':'');open=true}
  html+=rowHtml(r,i)
 })
 results.innerHTML=html+(open?'</div>':'')
 for(const host of results.querySelectorAll('[data-chips]'))drawChips(host,state.rows[host.dataset.chips])
 const kind=!state.actions&&input.value.trim()&&state.rows[0]?.kind==='capture'?state.rows[0].reading.kind:''
 kindBar.hidden=!!state.actions||!input.value.trim()
 kindBar.innerHTML='<span>Add as</span>'+kindList().map(k=>'<button type="button" data-kind="'+k+'" aria-pressed="'+(k===kind)+'">'+KINDS[k][0]+'</button>').join('')
 kindBar.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
 say('')
 fade()
}
// The list fades at its foot while more rows sit below.
const fade=()=>results.classList.toggle('f12-fade',results.scrollHeight-results.scrollTop-results.clientHeight>2)
results.addEventListener('scroll',fade,{passive:true})
function mark(i){
 const n=state.rows.length;if(!n)return
 state.at=(i+n)%n
 for(const el of results.querySelectorAll('.command-item')){const on=+el.dataset.index===state.at;el.classList.toggle('selected',on);el.setAttribute('aria-selected',String(on))}
 const el=results.querySelector('.selected')
 if(state.at===0)results.scrollTop=0;else el?.scrollIntoView({block:'nearest'})
 say('')
}
function setText(text){input.value=text;if(!text.trim())state.list='';keepDraft();state.at=0;state.actions=null;draw()}
const keepDraft=()=>attempt(()=>input.value.trim()?sessionStorage.setItem(DRAFT,input.value):sessionStorage.removeItem(DRAFT))
function setKind(kind){state.forced=kind;state.list='';state.at=0;state.actions=null;draw();results.scrollTop=0}
function nextKind(step){
 const list=kindList(),first=state.rows[0],now=state.forced||(first?.kind==='capture'?first.reading.kind:'')
 setKind(list[(list.indexOf(now)+step+list.length)%list.length])
}

let home=null
const fit=()=>{const v=window.visualViewport;dialog.style.setProperty('--f12-h',(v?.height||innerHeight)+'px');dialog.style.setProperty('--f12-top',(v?.offsetTop||0)+'px');if(isOpen())results.querySelector('.selected')?.scrollIntoView({block:'nearest'})}
window.visualViewport?.addEventListener('resize',fit);window.visualViewport?.addEventListener('scroll',fit)
/** @param {string} [text] */
function open(text){
 ui.closePopover()
 const draft=attempt(()=>sessionStorage.getItem(DRAFT),'')||''
 if(!isOpen()){
  const toasts=$('toastContainer');home=toasts?.parentElement
  dialog.showModal();dialog.classList.add('active')
  if(toasts)dialog.append(toasts)
 }
 input.value=typeof text==='string'?text:draft
 Object.assign(state,{at:0,all:false,forced:'',actions:null,list:''})
 fit();draw();results.scrollTop=0
 input.focus({preventScroll:true})
 // While a closing fade still runs, the field has no layout and refuses the focus.
 if(document.activeElement!==input){for(const a of dialog.getAnimations())a.finish();input.focus({preventScroll:true})}
 if(typeof text==='string')input.setSelectionRange(text.length,text.length);else input.select()
 return true
}
function close(){
 if(!isOpen())return
 const toasts=dialog.querySelector('#toastContainer');if(toasts)(home?.isConnected?home:document.body).append(toasts)
 dialog.classList.remove('active');dialog.close()
 if(document.activeElement===document.body||document.activeElement===input)$('v8Nav')?.querySelector('.active')?.focus({preventScroll:true})
}
dialog.addEventListener('cancel',e=>{e.preventDefault();close()})
dialog.addEventListener('mousedown',e=>{if(e.target===dialog)close()})

/** @param {any} r */
function run(r){
 if(!r)return false
 if(r.blocked||r.disabled){
  const chip=results.querySelector('.selected .st-read.unclear button[data-chip]')
  if(chip&&r.reading?.chips.some(c=>c.state==='unclear'&&c.options))chip.click()
  // The part that is missing takes the focus.
  else if(r.ask||r.missing||r.defs?.some(c=>c.need))(askField()||/** @type {HTMLElement|null} */(results.querySelector('.selected :is(.need button,.st-offer,[data-f12=pick])')))?.focus()
  say(r.problem||(r.missing?'Pick a subject or create '+r.missing.toUpperCase():'This cannot run now'))
  return false
 }
 if(r.kind==='capture')return r.run()
 if(r.stay){r.run();return true}
 const from=activeSub()
 close();clear()
 r.run()
 // A new section takes focus to its tab, unless the page has placed it on a record.
 if(from!==activeSub()&&!document.querySelector('dialog[open],.st-popover')&&(document.activeElement===document.body||document.activeElement?.closest('#mast')))/** @type {HTMLElement|null} */($('v8Nav').querySelector('.active'))?.focus({preventScroll:true})
 return true
}
const clear=()=>{input.value='';state.forced=state.list='';keepDraft()}

// A saved line closes the input. Its notice offers Undo and Open.
function save(reading,quiet){
 const out=attempt(()=>C.commit(reading,isOpen()&&reading.kind==='task'&&state.list?{kind:state.list}:{}),{ok:false,problem:'Not saved. Try again'})||{ok:true}
 if(!out.ok){const why=out.problem||'Not saved. Check the line';if(isOpen())say(why);else showToast(why,'warning');return false}
 if(!quiet){close();clear()}
 const made=out.result,kind=made?.kind,id=made?.ids?.[0]
 if(id!=null&&!out.moved&&kind!=='start')offerOpen(kind,id)
 capturedReading({task:'todo',session:'log',card:'card'}[kind])
 return true
}
const firstPart=id=>{const list=S.sessions.list(),own=list.find(x=>x.id===id);return own?.groupId?list.filter(x=>x.groupId===own.groupId).sort((a,b)=>a.start-b.start)[0].id:id}
function offerOpen(kind,id){
 // A session split at midnight opens at its first part.
 const target=kind==='session'?firstPart(id):kind==='block'?S.records.block?.list().find(b=>b.blockId===id&&b.date>=localDate())?.id:id,toast=[...document.querySelectorAll('#toastContainer .toast:has(.toast-action)')].at(-1)
 if(target==null||!toast||!S.record(kind,target))return
 const b=document.createElement('button');b.type='button';b.className='f12-open';b.textContent='Open'
 b.onclick=e=>{e.stopPropagation();toast.remove();S.open({kind,id:target})}
 toast.querySelector('.toast-action').after(b)
}

// ---------- Actions of a row ----------

function openActions(r){
 if(!r?.more)return
 const list=[{label:r.verb||'Open',run:r.run},...(r.ref?attempt(()=>S.actions.for(r.ref.kind,r.ref.id),[]):[])]
 if(r.hidden)list.push({label:'Turn '+r.title+' back on',detail:'Shows it in '+tabName(r.hidden)+' again',run:()=>window.v8NavEnable(r.hidden)})
 const placeId=recent().has(r.id)&&r.id
 if(placeId)list.push({label:'Forget this place',detail:'Remove it from recent places',stay:true,run:()=>{forget(placeId,r.title);state.actions=null;state.at=0;draw()}})
 const used=new Set(list.map(a=>a.letter?.toUpperCase()).filter(Boolean))
 const rows=list.map((a,i)=>{
  let letter=a.letter?.toUpperCase()
  if(!letter){letter=[...String(a.label).toUpperCase()].find(c=>/[A-Z]/.test(c)&&!used.has(c))||'';used.add(letter)}
  return{id:'action:'+i,group:'Actions',kind:'action',letter,title:a.label,detail:a.detail||'',verb:'Run',danger:a.danger,disabled:a.disabled,stay:a.stay,run:a.run}
 })
 state.actions={rows,title:r.title,from:state.at};state.at=0;draw();input.focus()
}
function closeActions(){const at=state.actions.from;state.actions=null;draw();mark(at)}
S.actions.register('subject',x=>[{id:'f12-start',label:'Start a session',letter:'S',run:()=>W.v8StartSession(x.code,null)},{id:'f12-deck',label:'Open flashcards',letter:'F',run:()=>v7OpenDeck(x.code)},{id:'f12-task',label:'Add a task',letter:'T',run:()=>open(x.code+' ')}])

async function createSubject(r){
 const made=await ui.addSubject(r.missing.toUpperCase());if(!isOpen())return
 const toasts=$('toastContainer');if(toasts)dialog.append(toasts)
 if(made&&tight(made.code)!==tight(r.missing))input.value=input.value.replace(r.missing,made.code)
 draw();input.focus()
 return made
}
function pickSubject(anchor,r){
 ui.menu(anchor,S.subjects.list().map(x=>({label:x.code+(x.name?' · '+x.name:''),run:()=>r.ask?fillCard(r,'subject',x.code):useSubject(r,x.code)})),'Subject')
}
function useSubject(r,code){setText(input.value.replace(r.missing,code));input.focus();tell('Subject: '+code)}
// Free study keeps the length of the line and names no subject.
const startFree=r=>save({...r.reading,missing:'',problem:'',chips:[{type:'subject',value:'s-other',text:'Free study',state:'sure'}]})
// Other keeps the unknown name in the note. The rest of the line still has to be complete.
function logOther(r){
 const text=r.reading.text,at=text.toLowerCase().indexOf(r.missing.toLowerCase()),rest=C.read('log '+text.slice(0,at)+' '+text.slice(at+r.missing.length))[0]
 if(rest?.kind!=='log'||rest.problem){say(rest?.problem||'Add a length, such as 40m');return input.focus()}
 save({...rest,title:r.reading.title})
}
dialog.addEventListener('click',e=>{
 const target=/** @type {Element} */(e.target),kind=target.closest('[data-kind]'),act=/** @type {HTMLElement} */(target.closest('[data-f12]'))?.dataset.f12,row=target.closest('.command-item'),r=row&&state.rows[/** @type {HTMLElement} */(row).dataset.index]
 if(kind){setKind(/** @type {HTMLElement} */(kind).dataset.kind);return input.focus()}
 if(act==='close')return close()
 if(act==='back'){closeActions();return input.focus()}
 if(act==='more')return openActions(r)
 if(act==='create')return void createSubject(r)
 if(act==='pick')return pickSubject(target,r)
 if(act==='use')return useSubject(r,/** @type {HTMLElement} */(target.closest('[data-code]')).dataset.code)
 if(act==='free')return void startFree(r)
 if(act==='other')return void logOther(r)
 if(act==='ask')return answerAsk(target.closest('.f12-ask').querySelector('input'),r)
 if(!r||target.closest('.f12-chips :is(button,input,.f12-ask)'))return
 mark(+/** @type {HTMLElement} */(row).dataset.index);run(r)
})
input.addEventListener('input',()=>{if(state.actions)state.actions=null;if(!input.value.trim())state.forced=state.list='';state.at=0;state.all=false;keepDraft();draw();results.scrollTop=0})

// ---------- Keys inside the input ----------

const atEnd=()=>input.selectionStart===input.value.length&&input.selectionEnd===input.value.length
/** @type {any[]} */
const INNER=[
 {key:'ArrowDown',label:'Next row',run:()=>mark(state.at+1)},
 {key:'ArrowUp',label:'Previous row',run:()=>mark(state.at-1)},
 {key:'Enter',label:'Run the highlighted row',run:()=>run(state.rows[state.at])},
 {key:'Mod+Enter',label:'Add the line as a task',when:()=>input.value.trim()&&!state.actions,run:()=>{const t=attempt(()=>readAs(input.value.trim(),'task'),null);if(!t||t.problem)say(t?.problem||'Type a task');else save(t)}},
 {key:'Tab',label:'Change what the line adds',when:()=>input.value.trim()&&!state.actions,run:()=>nextKind(1)},
 {key:'ArrowRight',label:'Show the actions of a row, or go to its details',when:()=>!state.actions&&atEnd()&&(state.rows[state.at]?.more||chipButtons().length),run:()=>state.rows[state.at].more?openActions(state.rows[state.at]):chipButtons()[0].focus()},
 {key:'ArrowLeft',label:'Leave the actions',when:()=>state.actions,run:closeActions},
 {key:'Escape',label:'Clear the text, then close',run:()=>state.actions?closeActions():input.value?setText(''):close()}
]
for(const k of INNER)S.keys.register({...k,scope:'search'})
S.keys.register({key:'Mod+k',scope:'search',label:'Open or close Search study',run:()=>isOpen()?close():open()})
const chord=e=>(e.ctrlKey||e.metaKey?'Mod+':'')+(e.altKey?'Alt+':'')+(e.shiftKey&&e.key.length>1?'Shift+':'')+(e.key.length===1?e.key.toLowerCase():e.key)
addEventListener('keydown',e=>{
 if(e.isComposing)return
 const stop=()=>{e.preventDefault();e.stopImmediatePropagation()}
 if(chord(e)==='Mod+k'){stop();return isOpen()?close():open()}
 const host=e.target instanceof Element&&e.target.closest('dialog')
 if(!isOpen()||host&&host!==dialog||document.querySelector('.st-popover'))return
 if(e.target!==input){
  const el=/** @type {any} */(e.target),list=chipButtons(),i=list.indexOf(el),field=el.matches?.('[data-ask]')
  if(e.key==='Escape'){stop();input.focus();if(state.actions)closeActions()}
  else if(field&&e.key==='Enter'){stop();if(!e.repeat)answerAsk(el,state.rows[state.at])}
  else if(i>=0&&!field&&['ArrowLeft','ArrowRight'].includes(e.key)){stop();(list[i+(e.key==='ArrowRight'?1:-1)]||(e.key==='ArrowLeft'?input:list[i])).focus()}
  else if(i>=0&&['ArrowUp','ArrowDown'].includes(e.key)){stop();input.focus();mark(state.at+(e.key==='ArrowDown'?1:-1))}
  return
 }
 const action=state.actions&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key.length===1&&state.rows.find(r=>r.letter===e.key.toUpperCase())
 if(action){stop();run(action);return}
 if(state.actions&&e.key==='Backspace'){stop();closeActions();return}
 const hit=INNER.find(k=>k.key===chord(e))
 if(hit&&(!hit.when||hit.when())){stop();if(!e.repeat||hit.key.startsWith('Arrow'))hit.run();return}
 e.stopImmediatePropagation()
},true)

// ---------- Section strip ----------

function strip(tab){
 const nav=W.v8Nav,wrap=$('v8SubNav'),config=nav.config[tab]
 if(!wrap)return
 let note=$('f12Visit')
 if(!note){note=document.createElement('p');note.id='f12Visit';wrap.after(note)}
 if(!config||tab==='today'||config.subs.length<2){wrap.style.display='none';wrap.innerHTML='';note.hidden=true;return}
 const now=v8._currentSub[tab]||config.default,off=isHidden(now)
 wrap.style.display='flex'
 wrap.innerHTML=nav.ordered(tab).filter(x=>!isHidden(x.id)||x.id===now).map(x=>'<button class="v8-sub-item'+(x.id===now?' active':'')+(isHidden(x.id)?' v8-sub-off':'')+'" data-sub="'+x.id+'" title="'+esc(nameOf(x.id))+'" onclick="v8GoSub(\''+x.id+'\')"><span class="v8-sub-label">'+esc(nameOf(x.id))+'</span></button>').join('')
 note.hidden=!off
 note.innerHTML=off?'<span>'+esc(nameOf(now))+' is hidden. It shows for this visit.</span><button type="button" class="fx-btn small" data-show="'+now+'">Turn back on</button>':''
}
document.addEventListener('click',e=>{const b=e.target instanceof Element&&/** @type {HTMLElement} */(e.target.closest('#f12Visit [data-show]'));if(!b)return;const id=b.dataset.show;window.v8NavEnable(id);/** @type {HTMLElement|null} */(document.querySelector('#v8SubNav [data-sub="'+id+'"]'))?.focus({preventScroll:true})})
const tabName=id=>({plan:'Plan',review:'Review'})[W.v8Nav.tabOf(id)]||'the menu'
const redrawStrip=()=>{strip(v8._currentTab);if(v8._currentTab!=='today')W.v8Nav.ordered(v8._currentTab).length&&document.querySelectorAll('#v8SubNav button').forEach(b=>b.classList.contains('active')&&b.setAttribute('aria-current','page'));drawArrange()}
function changeNav(label,fn){
 return S.undo.run(label,()=>{fn(W.v8Nav.prefs);W.v8Nav.save();window.applyLayoutState?.();S.quietly(redrawStrip)})
}
window.v8NavDisable=id=>{
 const nav=W.v8Nav,tab=nav.tabOf(id)
 if(nav.ordered(tab).filter(x=>!isHidden(x.id)).length<2&&!isHidden(id))return void showToast(nameOf(id)+' is the last section in '+tabName(id)+', so it stays','warning')
 changeNav(nameOf(id)+' hidden',p=>{p.off={...p.off,[id]:true}})
 if(v8.visit===id)v8.visit=''
 if(activeSub()===id)v8GoTo(tab)
}
window.v8NavEnable=id=>{changeNav(nameOf(id)+' is back',p=>{p.off={...p.off};delete p.off[id]})}
window.v8NavMove=(id,step)=>{
 const nav=W.v8Nav,tab=nav.tabOf(id),list=nav.ordered(tab).map(x=>x.id),from=list.indexOf(id)
 moveTo(id,from+step)
}
function moveTo(id,to){
 const nav=W.v8Nav,tab=nav.tabOf(id),list=nav.ordered(tab).map(x=>x.id),from=list.indexOf(id)
 if(from<0||to<0||to>=list.length||to===from)return
 list.splice(to,0,list.splice(from,1)[0])
 const at=nameOf(id)+' moved to position '+(to+1)+' of '+list.length
 changeNav(at,p=>{p.order={...p.order,[tab]:list}})
 // Follows the position that the shared reorder control reads out.
 setTimeout(()=>ui.say(at))
}
window.v8GoSub=id=>{
 const tab=v8._currentTab;if(!W.v8Nav.config[tab])return
 if(isHidden(id))v8.visit=id
 v8._currentSub[tab]=id
 attempt(()=>localStorage.setItem('v8_last_sub_'+tab,id))
 v8GoTo(tab)
}

// ---------- Arrange panel ----------

let arranging=/** @type {any} */(null)
function drawArrange(){
 if(!arranging?.el.isConnected)return
 const nav=W.v8Nav,box=arranging.body.querySelector('#v8NavTools'),at=/** @type {any} */(document.activeElement)?.dataset?.k
 for(const tab of['plan','review']){
  const list=nav.ordered(tab),shown=list.filter(x=>!isHidden(x.id)).length
  box.querySelector('[data-tab="'+tab+'"]').innerHTML=list.map((x,i)=>{
   const name=nameOf(x.id),off=isHidden(x.id),b=(act,label,text,disabled)=>'<button type="button" class="fx-btn small" data-arrange="'+act+'" data-k="'+act+':'+x.id+'" aria-label="'+esc(label)+'"'+(disabled?' disabled':'')+'>'+text+'</button>'
   return'<li data-id="'+x.id+'" class="'+(off?'off':'')+'"><button type="button" class="f12-grip" data-handle aria-label="Drag '+esc(name)+'. Alt and an arrow key also move it">'+icon('equal')+'</button><span>'+esc(name)+(off?'<small>Hidden</small>':'')+'</span>'+
    b('up','Move '+name+' up','Up',!i||off)+b('down','Move '+name+' down','Down',off||i>=shown-1)+b(off?'show':'hide',(off?'Show ':'Hide ')+name,off?'Show':'Hide',!off&&shown<2)+'</li>'
  }).join('')
 }
 if(at){const[act,id]=at.split(':'),el=box.querySelector('[data-k="'+at+'"]:not(:disabled)')||box.querySelector('[data-id="'+id+'"] [data-arrange]:not(:disabled)');el?.focus({preventScroll:true})}
}
function arrange(){
 if(arranging?.el.isConnected)return
 close()
 arranging=ui.sheet({title:'Arrange sections',content:'<p>Drag a row, or use Up and Down. A hidden section still opens from search.</p><div id="v8NavTools">'+[['plan','Plan'],['review','Review']].map(([tab,name])=>'<h3>'+name+'</h3><ul class="v8nt-actions" data-tab="'+tab+'"></ul>').join('')+'</div>',onClose:()=>{arranging=null;$('arrangeSections')?.setAttribute('aria-expanded','false')},actions:[{label:'Done',primary:true}]})
 $('arrangeSections')?.setAttribute('aria-expanded','true')
 for(const list of arranging.body.querySelectorAll('ul'))ui.reorder(list,{onMove:(id,to)=>moveTo(id,to)})
 arranging.body.addEventListener('click',e=>{
  const b=e.target.closest('[data-arrange]');if(!b)return
  const id=b.closest('[data-id]').dataset.id,act=b.dataset.arrange
  if(act==='up'||act==='down')window.v8NavMove(id,act==='up'?-1:1)
  else if(act==='hide')window.v8NavDisable(id)
  else window.v8NavEnable(id)
 })
 drawArrange()
}
if($('arrangeSections')){$('arrangeSections').onclick=arrange;$('arrangeSections').setAttribute('aria-haspopup','dialog')}
S.onRefresh(['v8_nav_prefs','sectionLayout_v1'],()=>{
 const nav=W.v8Nav;if(!nav)return
 if(!localStorage.getItem('v8_nav_prefs')&&!localStorage.getItem('sectionLayout_v1'))Object.assign(nav.prefs,{off:{},order:{}})
 nav.load();redrawStrip()
})

// ---------- Browser history ----------

// Each section change is one step. A step keeps its scroll and open record.
let here=/** @type {any} */(null),moving=false,quiet=false,replacing=false,queued=false,stampLater=0
const store=(push)=>attempt(()=>push?history.pushState(here,''):history.replaceState(here,''))
const splitRef=ref=>{const[kind,...id]=String(ref||'').split(':');return{kind,id:id.join(':')}}
function openRef(){
 const row=[...document.querySelectorAll('.v8-show [aria-expanded=true]')].map(x=>x.closest('[data-ref]')).find(Boolean)
 if(row)return /** @type {HTMLElement} */(row).dataset.ref
 const el=here?.open&&document.querySelector('.v8-show [data-ref="'+CSS.escape(here.open)+'"]')
 return el&&!el.querySelector('[aria-expanded=false]')?here.open:''
}
function stamp(){if(!here||moving||here.sub!==activeSub())return;here={...here,top:Math.round(scrollY),open:openRef()};store()}
function settle(extra={}){
 if(!here||moving||quiet)return
 const sub=activeSub()
 if(sub===here.sub){if(extra.open){here={...here,open:extra.open};store()}return}
 if(v8.visit&&v8.visit!==sub)v8.visit=''
 if(replacing){here={f12:1,n:here.n,sub,top:0,open:extra.open||''};return store()}
 store()
 here={f12:1,n:here.n+1,sub,top:0,open:extra.open||'',via:!!extra.via}
 store(true)
}
// Lists can draw late, so the scroll is set again until it holds or the student moves.
function scrollSoon(top){
 let left=12,free=true
 const stop=()=>{free=false},events=['wheel','touchstart','keydown','pointerdown']
 for(const n of events)addEventListener(n,stop,{once:true,passive:true})
 const step=()=>{
  if(free&&Math.abs(scrollY-top)>1)scrollTo({top,behavior:'instant'})
  if(free&&--left>0)setTimeout(step,60);else for(const n of events)removeEventListener(n,stop)
 }
 step()
}
function reopen(ref){const t=splitRef(ref);if(ref&&S.record(t.kind,t.id))attempt(()=>openRaw(t))}
function closeTop(){
 if(document.querySelector('.st-popover')){ui.closePopover();return true}
 if(isOpen()){close();return true}
 const sheet=[...document.querySelectorAll('dialog.st-dialog[open]')].at(-1);if(sheet){/** @type {HTMLElement} */(sheet.querySelector('.st-close'))?.click();return true}
 if(document.body.classList.contains('focus-mode-active')){toggleFocusMode();return true}
 return false
}
attempt(()=>{history.scrollRestoration='manual'})
const saved=attempt(()=>history.state?.f12?history.state:null,null)
if(saved&&window.v8)v8.visit=saved.sub
document.addEventListener('studyview',()=>{
 if(!here){
  const sub=activeSub(),same=saved?.sub===sub
  here=same?{...saved}:{f12:1,n:saved?.n||0,sub,top:0,open:''};store()
  if(same&&(saved.top||saved.open)){quiet=true;reopen(saved.open);quiet=false;scrollSoon(saved.top)}
  return
 }
 if(quiet||queued)return
 queued=true;queueMicrotask(()=>{queued=false;settle()})
})
addEventListener('scroll',()=>{
 if(here&&here.sub===activeSub()&&!moving){here.top=Math.round(scrollY);clearTimeout(stampLater);stampLater=window.setTimeout(stamp,150)}
},{passive:true})
addEventListener('pagehide',stamp)
addEventListener('popstate',e=>{
 const s=e.state
 if(moving){moving=false;if(s?.f12)here=s;return}
 if(!s?.f12||!here)return
 const back=s.n<here.n
 if(back&&closeTop()){moving=true;history.go(here.n-s.n);return}
 const was=here;here=s;quiet=true
 if(!(back&&was.via&&was.n-s.n===1&&backRaw()&&activeSub()===s.sub)){if(isHidden(s.sub))v8.visit=s.sub;jump(s.sub)}
 reopen(s.open);quiet=false
 scrollSoon(s.top||0)
})
const openRaw=S.open,backRaw=S.back
S.open=target=>{
 const from=activeSub(),ok=openRaw(target),ref=target.kind&&target.id!=null?target.kind+':'+target.id:''
 if(ok&&ref)touch(target.kind,target.id)
 settle({open:ok?ref:'',via:from!==activeSub()})
 return ok
}
S.back=()=>{
 const step=here?.via&&here.n>0
 if(!backRaw())return false
 if(step){moving=true;here={...here,sub:activeSub()};history.back();setTimeout(()=>{moving=false},600)}
 return true
}
{const b=/** @type {HTMLElement} */(document.querySelector('.st-back'));if(b)b.onclick=()=>S.back()}

// ---------- Links ----------

const decode=t=>attempt(()=>decodeURIComponent(t),t)
function startWithCancel(subject){
 const code=subject||v8._currentTop||firstSubject()
 if(!S.session)return W.v8StartSession(code,null)
 if(S.session.start({subject:code,go:true,toast:false}))showToast('Started · '+(S.subjects.byCode(code)?.code||'Study'),'success',{label:'Cancel',fn:()=>S.session.cancel()})
}
// The address part after # opens a section or a record, starts a session or fills the input.
function link(event){
 const raw=(location.hash||'').slice(1);if(!raw)return
 const changed=event?.type==='hashchange'
 setTimeout(()=>{
  const[route,query]=raw.split(/\?(.*)/s),name=route.toLowerCase(),section=SECTIONS.find(x=>x.id===name||plain(nameOf(x.id))===name||x.names.includes(name))
  if(here&&changed)here={...here,n:here.n+1}
  replacing=true
  attempt(()=>{
   if(name.startsWith('open=')){const t=splitRef(decode(route.slice(5)));S.open({kind:t.kind.toLowerCase(),id:t.id})}
   else if(name==='start'){goTo('today');startWithCancel()}
   else if(name==='capture'){goTo('today');open(new URLSearchParams(query||'').get('q')||'')}
   else if(name==='review'){v8GoTo('review');v7OpenReviewQueue?.()}
   else if(name==='plan'||name==='more')v8GoTo(name)
   else if(name.startsWith('subject=')){const x=S.subjects.resolve(decode(route.slice(8)).trim()).subject;if(x)startWithCancel(x.code);else showToast('No subject matches '+decode(route.slice(8)),'warning')}
   else if(section)goTo(section.id)
  })
  attempt(()=>history.replaceState(here,'',location.pathname+location.search))
  settle();store();replacing=false
 },200)
}

// ---------- Theme, sync and reminders ----------

const visibleAnchor=id=>{const el=$(id);return el?.getClientRects().length?el:document.querySelector('#f12Find')?.getClientRects().length?$('f12Find'):document.querySelector('#mast .brand')||document.body}
function themeMenu(anchor){ui.menu(anchor,MODES.map(([v,l])=>({label:l,detail:preferredMode()===v?'Current':v==='auto'?'Follows this device':'',run:()=>setMode(v)})),'Theme')}
function labelTheme(){
 const b=$('colorSwitch'),now=MODES.find(m=>m[0]===preferredMode())||MODES[2];if(!b)return
 b.innerHTML=icon(now[2]==='settings-2'?currentTheme==='light'?'sun':'moon':now[2]);b.title='Theme: '+now[1];b.setAttribute('aria-label',b.title);b.setAttribute('aria-haspopup','menu')
}
{
 const b=$('colorSwitch'),paint=window.paintMode
 b.removeAttribute('onclick');b.onclick=()=>themeMenu(b)
 window.paintMode=()=>{paint();labelTheme()}
 new MutationObserver(labelTheme).observe(document.documentElement,{attributes:true,attributeFilter:['data-mode']})
 S.onRefresh(['theme'],()=>window.paintMode())
 labelTheme()
}
const syncWords=text=>text.replace(/ · (\d+) pending/,(_,n)=>'. '+ui.plural(+n,'change')+' waiting to sync')
// The Hub's magnifier searches every tracker, so its name says so beside "Search study".
const HUB_SEARCH='Search all apps'
function labelSync(){
 for(const el of document.querySelectorAll('.tsync-navdot'))for(const name of['title','aria-label']){const t=el.getAttribute(name),next=t&&syncWords(t);if(next&&next!==t)el.setAttribute(name,next)}
 for(const el of document.querySelectorAll('#utilities .hn-injected[data-tab="hub-search"]'))for(const name of['title','aria-label'])if(el.getAttribute(name)!==HUB_SEARCH)el.setAttribute(name,HUB_SEARCH)
}
new MutationObserver(labelSync).observe($('utilities'),{subtree:true,childList:true,attributes:true,attributeFilter:['title','aria-label']})
labelSync()

function reminderState(){
 const p='Notification'in window?Notification.permission:'none'
 const on=[settings.notifyBlockStart&&'block starts',settings.reminderBefore>0&&settings.reminderBefore+' min before a block',settings.notifyBreaks&&'breaks',smartFeatures.breakReminders&&'class warnings'].filter(Boolean)
 const now=new Date(),m=now.getHours()*60+now.getMinutes(),plan=(day,after)=>attempt(()=>S.schedule?.reminderPlan?.(day),null)?.find(x=>x.min>after),next=on.length&&plan(localDate(),m),later=on.length&&!next&&plan(P.addDays(localDate(),1),-1)
 const list='Turned on: '+on.join(', ')+'.',off='Every reminder is off in Settings.'
 const text={granted:on.length?['Reminders arrive while this app is open.',list,next?'Next: '+next.at+', '+next.title+'.':later?'No more today. Next: tomorrow '+later.at+', '+later.title+'.':'No reminder is due today or tomorrow.']:['This browser allows notifications, but every reminder is off. Nothing will be sent.'],
  denied:['This browser blocks notifications for this page, so no reminder can arrive. Allow them in the browser’s site settings.',on.length?list:off],
  default:['Nothing is sent yet. Allow notifications to get reminders while this app is open.',on.length?list:off],
  none:['This browser has no notifications, so no reminder can arrive.']}[p]
 return{p,on,text,short:{granted:on.length?'On while the app is open':'Allowed, but every reminder is off',denied:'Blocked in the browser',default:'Not allowed yet',none:'Not supported here'}[p]}
}
let reminderBox=/** @type {any} */(null)
function drawReminders(){
 if(!reminderBox?.isConnected)return
 const r=reminderState(),b=(act,label,cls='')=>'<button type="button" class="fx-btn'+cls+'" data-do="'+act+'">'+label+'</button>',held=reminderBox.contains(document.activeElement)&&(/** @type {any} */(document.activeElement).dataset.do||'choose')
 const html='<h3>While the app is open</h3><div class="f12-state" role="status">'+r.text.map(t=>'<p>'+esc(t)+'</p>').join('')+'</div><div class="fx-actions">'+(r.p==='default'?b('allow','Allow',' primary'):'')+(r.p==='granted'&&r.on.length?b('test','Send test'):'')+b('choose','Reminders in Settings',r.p==='granted'&&!r.on.length?' primary':'')+'</div>'+
  (W.TrackersPush?.openSettings?'<h3>When the app is closed</h3><p>This needs a paired device.</p><div class="fx-actions">'+b('push','Set up')+'</div>':'')
 if(reminderBox.dataset.html===html)return
 reminderBox.dataset.html=html;reminderBox.innerHTML=html
 // A button that goes away hands its focus to the next useful one.
 if(held)(reminderBox.querySelector('[data-do="'+held+'"]')||reminderBox.querySelector('[data-do]'))?.focus({preventScroll:true})
}
function reminders(anchor){
 ui.popover(anchor,(el,done)=>{
  el.classList.add('f12-reminders');reminderBox=el;drawReminders()
  el.addEventListener('click',e=>{
   // Older code closes this panel on any click that reaches the page.
   e.stopPropagation()
   const act=e.target.closest('[data-do]')?.dataset.do
   if(act==='allow')requestNotificationPermission()
   if(act==='test')sendTestNotification()
   if(act==='choose'){done(false);const c=S.commands.get('setting-notifyBlockStart')||S.commands.get('setting-permission');c?c.run():goTo('settings')}
   if(act==='push'){done(false);W.TrackersPush.openSettings()}
  })
 },{label:'Reminders'})
}
// The bell used to ask for a paired device first. Local reminders need none.
document.addEventListener('click',e=>{
 const bell=e.target instanceof Element&&e.target.closest('.tpush-navbell');if(!bell)return
 e.preventDefault();e.stopPropagation();reminders(bell)
},true)

// ---------- Shortcut help ----------

const SCOPES={global:'Anywhere',search:'In Search study',focus:'In Focus',run:'While reviewing cards',tabs:'On the section tabs'}
let helpSheet=/** @type {any} */(null)
function help(){
 if(helpSheet?.el.isConnected)return helpSheet.close()
 close()
 const all=S.keys.list(),order=['global',activeSub(),'search','tabs',...SECTIONS.map(x=>x.id),'focus','run'],scopes=[...new Set([...order,...all.map(k=>k.scope)])]
 const group=scope=>{
  const keys=all.filter(k=>k.scope===scope);if(!keys.length)return''
  // One line lists every key of the same job.
  const jobs=new Map();for(const k of keys)jobs.set(k.label,[...(jobs.get(k.label)||[]),k.key])
  return'<section><h3>'+esc(SCOPES[scope]||'In '+nameOf(scope))+'</h3><dl>'+[...jobs].map(([label,list])=>'<div><dt>'+esc(label)+'</dt><dd>'+list.map(capsOf).join('<i>or</i>')+'</dd></div>').join('')+'</dl></section>'
 }
 helpSheet=ui.sheet({title:'Keyboard shortcuts',kind:'wide',content:'<div class="f12-help">'+scopes.map(group).join('')+'</div>',onClose:()=>{helpSheet=null}})
 readable(helpSheet,'Keyboard shortcuts')
}
// A sheet of text scrolls by keyboard at every size.
function readable(sheet,name){const b=sheet.body;b.tabIndex=0;b.setAttribute('role','region');b.setAttribute('aria-label',name);b.removeAttribute('aria-labelledby')}
function lineHelp(){
 close()
 const all=S.subjects.list(),code=(all.find(x=>/\d{3}/.test(x.code))||all[0])?.code||'CSE205',tail=(/\d{3}/.exec(code)||[])[0]
 /** @type {any[]} */
 const rows=[['Lines',[['Task',[code+' problem set fri !high 45m']],['Session',['start '+code+' 30']],['Past study',['log '+code+' 45m heaps']],['Card',['card '+code+' | question | answer']],['Exam',[code+' mte 12 feb 10:00']],['Class',[code+' class tue 10-11']],['Note',['note bring the lab file']],...(S.attendance?[['Attendance',['absent '+code]]]:[])]],
  ['Parts of a line',[['Subject',[code,'its name',...(tail?[tail+', the number alone']:[])]],['Weekday',['fri','friday','thurs','next mon']],['Date',['today','tomorrow','in 3 days','25/12','25 dec']],['Without a date',['no date']],['Repeat',['every mon wed','every weekday']],['Time',['at 5pm','17:00','2-3pm']],['Length',['45m','1h 30m']],['Priority',['!low','!medium','!high','!urgent']],['Words to keep as they are',['"read friday notes"']]]]]
 readable(ui.sheet({title:'What you can type',kind:'wide',content:'<p>Every part shows as a chip before you save. Press a chip to change it.</p><div class="f12-help f12-lines">'+rows.map(([h,list])=>'<section><h3>'+h+'</h3><dl>'+list.map(([label,words])=>'<div><dt>'+label+'</dt><dd>'+words.map(w=>'<code>'+esc(w)+'</code>').join('')+'</dd></div>').join('')+'</dl></section>').join('')+'</div>',actions:[{label:'Try it',primary:true,run:s=>{s.close();open()}}]}),'What you can type')
}

// ---------- Global keys ----------

let waiting=/** @type {any} */(null)
const stopWaiting=()=>{clearTimeout(waiting?.timer);waiting=null}
// Arrows change the day only while nothing has focus. A focused control keeps them.
const freeArrow=e=>e.target===document.body||e.target===document.documentElement
function globalKeys(){
 const add=(key,label,run,when)=>S.keys.register({key,scope:'global',label,run,...(when&&{when})})
 add('/','Type in quick capture',focusCapture)
 add('?','Show these shortcuts',help)
 for(const x of SECTIONS)add('g '+x.key,'Go to '+nameOf(x.id),()=>goTo(x.id))
 add('d','Open Today',()=>v8GoTo('today'));add('p','Open Plan',()=>v8GoTo('plan'));add('r','Open Review',()=>v8GoTo('review'));add('m','Open Settings',()=>v8GoTo('more'))
 for(const[key,id]of[['1','schedule'],['2','todos'],['3','timer'],['4','attendance'],['5','analytics'],['6','settings']])add(key,'Open '+nameOf(id),()=>goTo(id))
 add('l','Open the timer page',()=>goTo('timer'))
 add('t','Add a task',addTask)
 add('f','Open or leave Focus',()=>toggleFocusMode())
 add('h','Show or hide finished blocks',()=>toggleCompletedBlocks())
 add('ArrowLeft','Previous day in Schedule',()=>navigateDayBy(-1),freeArrow);add('ArrowRight','Next day in Schedule',()=>navigateDayBy(1),freeArrow)
 add(' ','Pause or resume the task timer',()=>S.session?S.session.toggle():toggleFirstTimer(),()=>activeSub()==='todos'&&(!S.session||!!S.session.current()))
}
function addTask(){
 goTo('todos')
 const hit=S.keys.list().find(k=>k.scope==='todos'&&k.key==='a')
 if(hit)hit.run();else $('todoInput')?.focus()
}
function focusCapture(){goTo('today');const field=$('v8CaptureInput');if(field?.getClientRects().length)field.focus();else open()}
// On the section tabs the arrows move from tab to tab.
for(const[key,step]of /** @type {[string,number][]} */([['ArrowLeft',-1],['ArrowRight',1]]))S.keys.register({key,scope:'tabs',label:step<0?'Previous section':'Next section',run:()=>{
 const list=/** @type {HTMLElement[]} */([...document.querySelectorAll('#v8SubNav [data-sub]')]),at=list.findIndex(b=>b===document.activeElement),to=list[(at+step+list.length)%list.length]?.dataset.sub
 if(at<0||!to)return
 window.v8GoSub(to);/** @type {HTMLElement|null} */(document.querySelector('#v8SubNav [data-sub="'+to+'"]'))?.focus({preventScroll:true})
}})
addEventListener('keydown',e=>{
 if(e.defaultPrevented||!['ArrowLeft','ArrowRight'].includes(chord(e))||!(e.target instanceof Element)||!e.target.closest('#v8SubNav [data-sub]')||document.querySelector('dialog[open],.st-popover'))return
 e.preventDefault();e.stopImmediatePropagation();S.keys.list().find(k=>k.scope==='tabs'&&k.key===e.key)?.run(e)
},true)
// G waits for a letter. A page that uses G by itself gets it when no letter follows.
addEventListener('keydown',e=>{
 const t=e.target
 if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||!(t instanceof HTMLElement)||t.matches('input:not([type=checkbox],[type=radio]),textarea,select')||t.isContentEditable||document.querySelector('dialog[open],.st-popover')||document.body.classList.contains('focus-mode-active')||document.body.dataset.keyScope)return stopWaiting()
 const key=e.key.toLowerCase()
 if(waiting){
  const hit=S.keys.list().find(k=>k.scope==='global'&&k.key==='g '+key);stopWaiting()
  if(hit){e.preventDefault();e.stopImmediatePropagation();hit.run(e);return}
 }
 if(key!=='g'||e.repeat)return
 e.preventDefault();e.stopImmediatePropagation()
 const own=S.keys.list().find(k=>k.key==='g'&&k.scope===activeSub()&&(!k.when||k.when(e)))
 waiting={timer:setTimeout(()=>{waiting=null;own?.run(e)},own?600:1500)}
},true)
globalKeys()

// ---------- Capture on Today ----------

function preview(){
 const box=$('v8CapturePreview'),field=$('v8CaptureInput');if(!box||!field)return
 const r=field.value.trim()&&rowsFor(field.value)[0]
 box.innerHTML=r?'<span class="'+(r.blocked?'err':'ok')+'">'+esc(r.verb+' · '+r.title+(r.problem?'. '+r.problem:r.sum?'. '+r.sum:''))+'</span>':''
}
// The field runs the first row, so Today and the header give the same result.
function runField(){
 const field=$('v8CaptureInput'),text=field?.value.trim();if(!text)return false
 const r=rowsFor(text)[0]
 if(r.blocked){showToast(r.problem||(r.missing?'Pick a subject or create '+r.missing:'Pick a subject first'),'warning');return false}
 const done=r.kind==='capture'?save(r.reading,true):(r.run(),true)
 if(done){field.value='';preview();window.v8Render?.()}
 return done
}
function wire(){
 const field=$('v8CaptureInput');if(!field||field.dataset.f12)return
 field.dataset.f12='1'
 const move=text=>{field.value='';preview();open(text)}
 field.addEventListener('input',preview)
 field.addEventListener('click',()=>move(field.value))
 field.addEventListener('keydown',e=>{
  if(e.key==='Enter'){e.preventDefault();return void runField()}
  if(e.key==='Escape'){
   // The first press clears the line. On an empty field it moves to the menu, where single keys work again.
   e.preventDefault();e.stopPropagation()
   if(field.value){field.value='';return preview()}
   return void /** @type {HTMLElement|null} */($('v8Nav').querySelector('.active'))?.focus({preventScroll:true})
  }
  // Typing moves to the shared input before the letter lands.
  if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&!e.altKey)move(field.value)
 })
}
window.v8RunCapture=runField
window.runDeskCapture=()=>$('v8CaptureInput')?.value.trim()?void runField():void open('')

// ---------- Older names ----------

const oldRun=window.runCommand
W.openCommandPalette=text=>{if(!isOpen()||typeof text==='string')open(typeof text==='string'?text:undefined)}
window.closeCommandPalette=close
window.filterCommands=window.renderCommands=query=>{if(isOpen())setText(String(query??''))}
window.runCommand=id=>{close();const c=S.commands.get(id)||S.commands.get(NEWER[id]);if(sectionOf(id))return goTo(id);return c?c.run(''):oldRun(id)}
window.toggleShortcutsHelp=window.showKeyboardShortcuts=help
window.toggleTheme=()=>setMode(currentTheme==='dark'?'light':'dark')
window.toggleNotificationMenu=event=>{event?.stopPropagation?.();reminders(event?.currentTarget instanceof HTMLElement?event.currentTarget:visibleAnchor('studyCommands'))}
window.closeNotificationMenu=()=>{if(reminderBox?.isConnected)ui.closePopover()}
{const update=window.updateNotificationUI;window.updateNotificationUI=()=>{update();drawReminders()}}
// Lines read by the old parser still save through the shared one.
const fromOld=p=>p&&{todo:'todo: '+p.title+(p.subject&&p.subject!=='Other'?' '+p.subject:'')+(p.priority?' !'+plain(p.priority):'')+(p.due?' '+localDate(p.due):''),start:p.subject+' '+p.minutes,log:'log '+p.subject+' '+p.minutes+'m',card:'card '+p.subject+' | '+p.front+' | '+p.back}[p.kind]
const describe=p=>{const text=fromOld(p);if(!text)return p?.kind==='error'?'<span class="err">'+esc(p.msg)+'</span>':'';const r=rowsFor(text)[0];return'<span class="'+(r.blocked?'err':'ok')+'">'+esc(r.verb+' · '+r.title)+'</span>'}
const execute=p=>{const text=fromOld(p);if(!text){if(p?.kind==='error')showToast(p.msg,'warning');return false}const r=rowsFor(text)[0];return r.kind==='capture'&&!r.blocked?save(r.reading,true):false}
const studyCommands=()=>[['cmd-review','f08-review'],['cmd-suggest','f12-suggest'],['cmd-deadline','f12-deadline'],['cmd-distract','focus-distract'],['cmd-break','focus-break'],['cmd-export','f12-backup']].flatMap(([id,to])=>{const c=S.commands.get(to);return c?[{id,title:c.title,desc:'',icon:'',run:()=>c.run('')}]:[]}).concat(S.subjects.list().map(x=>({id:'cmd-subj-'+x.code,title:'Open '+x.code+' Deck',desc:'',icon:'',run:()=>v7OpenDeck(x.code)})))

// ---------- Openers ----------

{
 const field=$('studyCommands')
 if(field){field.innerHTML=icon('search')+'<span>Search study</span><span class="f12-hint" aria-hidden="true">'+caps('Mod+k')+'</span>';field.title='Search, run or add anything';field.setAttribute('aria-label','Search study');field.setAttribute('aria-haspopup','dialog');field.onclick=()=>open()}
 const find=document.createElement('button')
 find.type='button';find.id='f12Find';find.setAttribute('aria-label','Search study');find.setAttribute('aria-haspopup','dialog')
 find.innerHTML='<i>'+icon('search')+'</i><span>Search</span>';find.onclick=()=>open()
 $('v8Nav').querySelector('[data-tab=review]').before(find)
 panel.querySelector('.command-footer').innerHTML='<span class="f12-note" role="status"></span><span class="f12-legend">'+[['ArrowUp ArrowDown','Move'],['Enter','Run'],['Tab','Kind'],['ArrowRight','Actions'],['Mod+Enter','Add task']].map(([k,l])=>'<span>'+caps(k)+l+'</span>').join('')+'</span>'
}
S.on(null,()=>{if(isOpen()&&!state.actions&&!results.contains(document.activeElement)){const at=state.at;draw();mark(at)}})
S.finder={open,close,run:text=>run(rowsFor(text)[0]),
 rows:(text,kind)=>rowsFor(text,kind).map(r=>({id:r.id,group:r.group,kind:r.kind,title:r.title,verb:r.verb||'',detail:r.detail||'',problem:r.problem||'',reading:r.reading?.kind||''})),
 arrange,help,forget,go:goTo}
window['f12']={describe,execute,link,strip,studyCommands,keys(){},wire}
window.v7Commands=studyCommands()
})()
