// Marks: where the student stands, what each paper needs, and one ledger to edit it all.
;(()=>{
const S=Study,ui=S.ui,K=S.kit,R=S.marksRules,P=S.planner,esc=ui.esc,plural=ui.plural,fmt=R.fmt
const KEY='marksState_v1',LINK='exam-component'
const GRADES=['O','A+','A','B+','B','C','D','E','F','G','I','S'],ZERO=['E','F','G','I']
const TYPES=[['theory','Theory'],['theoryNoMte','Theory, no MTE'],['theory_practical','Theory + practical'],['practical','Practical only']]
const TYPE_NAMES={theory:'Theory',theory_practical:'Theory + practical',practical:'Practical only'}
const ROLES=[['attendance','Attendance'],['ca','CA'],['mte','MTE'],['ete','ETE, theory'],['practical','End-term practical']]
const DIFFICULTY=[[1,'Easy'],[2,'Light'],[3,'Normal'],[4,'Hard'],[5,'Very hard']]
const UNCONFIRMED='Not confirmed by LPU rules'
/** @type {[string,string,any[]][]} */
const RULES=[
 ['combinedMethod','ETE + MTE combined for the 30% rule',[['weightage','By weightage'],['raw','By raw marks']]],
 ['boundary','A total between two bands',[['exact','Compare the exact total'],['round','Round to a whole mark first']]],
 ['retake30','The 30% rule on a retake paper',[['apply','Applies'],['waive','Does not apply']]],
 ['attemptsAllowed','Reappear attempts before F',Array.from({length:10},(_,i)=>[i+1,String(i+1)])],
 ['gpaDisplay','TGPA and CGPA display',[['round','Rounded to 2 decimals'],['truncate','Cut at 2 decimals']]],
 ['practicalRetakeMte','MTE weight on a theory + practical retake',[['spread','Shared by both papers'],['exclude','Moves to the ETE']]]
]
const METHOD={weightage:'by weightage',raw:'by raw marks'}
const host=S.host('F07')
const num=v=>{const n=R.num(v);return Number.isFinite(n)?n:null}
const same=(a,b)=>String(a)===String(b)
const rules=()=>R.rulesOf(marksState.rules)
const cuts=()=>marksState.cutoffs
const paperName=role=>role==='ete'?'ETE':'Practical'

// ---------- Store ----------

const code=name=>String(name??'').split(':')[0].trim()
function subjectOf(c){
 const own=c.subjectId&&S.subjects.get(c.subjectId)
 if(own)return own
 const hit=S.subjects.resolve(code(c.name))
 return hit.subject&&!hit.subject.reserved&&hit.match!=='near'?hit.subject:null
}
const short=c=>subjectOf(c)?.code||code(c.name)||'Course'
const longName=c=>{const at=String(c.name).indexOf(':');return at>0?c.name.slice(at+1).trim():subjectOf(c)?.name||''}
const everyCourse=()=>marksState.semesters.flatMap(term=>term.subjects.map(course=>({term,course})))
const locate=id=>everyCourse().find(x=>same(x.course.id,id))||null
const locatePart=id=>everyCourse().flatMap(x=>x.course.components.map(part=>({...x,part}))).find(x=>same(x.part.id,id))||null
const locateAttempt=id=>everyCourse().flatMap(x=>(x.course.attempts||[]).map(attempt=>({...x,attempt}))).find(x=>same(x.attempt.id,id))||null
const termOf=id=>marksState.semesters.find(t=>same(t.id,id))||null

// Older readers use these fields, so they follow the attempts.
function project(c){
 const r=R.courseResult(c,cuts(),marksState.rules)
 c.chancesUsed=(c.attemptsReview?c.attemptsBefore||0:0)+r.used
 c.reappear=R.FAILS.includes(r.counted)
}
// Every write runs through here. It saves once and can be undone.
function change(label,fn,options){
 return S.undo.run(label,()=>{
  const was=new Map(everyCourse().map(x=>[x.course,JSON.stringify(x.course)]))
  try{
   const result=fn(marksState)
   if(result!==false){
    for(const{course}of everyCourse())if(was.get(course)!==JSON.stringify(course))project(course)
    saveMarksState()
   }
   return result
  }catch(error){readStored();throw error}
 },options)
}
const edit=(id,label,fn,options)=>{const x=locate(id);return x?change(short(x.course)+' '+label,()=>fn(x.course,x.term),options):null}

// Missing older fields get the values the app has always given them.
function fill(state){
 const next={improveThreshold:7,seedVersion:5,...state}
 let touched=Object.keys(next).length!==Object.keys(state).length
 const base={targetSGPA:null},each={components:[],reappearMode:false,chancesTotal:5,locked:false,difficulty:3,plannedRetake:null}
 next.semesters=state.semesters.map(t=>{
  const term=t.targetSGPA===undefined||!Array.isArray(t.subjects)?{...base,...t,subjects:Array.isArray(t.subjects)?t.subjects:[]}:t
  const subjects=term.subjects.map(c=>{
   const missing=Object.keys(each).filter(k=>c[k]==null&&!(k==='plannedRetake'&&c[k]===null))
   if(!missing.length&&c.chancesUsed!=null)return c
   return{...c,...Object.fromEntries(missing.map(k=>[k,structuredClone(each[k])])),chancesUsed:c.chancesUsed??(c.reappearMode?1:0)}
  })
  if(term===t&&subjects.every((c,i)=>c===term.subjects[i]))return t
  touched=true
  return{...term,subjects}
 })
 return touched?next:state
}
function readStored(){
 const raw=localStorage.getItem(KEY)
 let stored=null
 try{stored=JSON.parse(raw)}catch(error){console.warn('[Marks] saved marks could not be read',error)}
 if(!stored||!Array.isArray(stored.semesters)){if(raw===null)marksState=getDefaultMarksSeed();return null}
 const next=R.migrateState(fill(stored))
 marksState=next
 return next===stored?null:{raw,migrated:(stored.cutoffsVersion||0)<3||!stored.cutoffs||stored.semesters.some(t=>(t.subjects||[]).some(c=>!Array.isArray(c.attempts)))}
}
let saving=null
// The old marks are copied to this device before the new shape replaces them.
function load(){
 const step=readStored()
 if(!step||saving===step.raw)return
 const store=()=>{saving=null;if(localStorage.getItem(KEY)===step.raw)saveMarksState()}
 if(!step.migrated){store();return}
 saving=step.raw
 S.device.set('snapshot-marks-'+Date.now(),{at:Date.now(),value:step.raw}).then(kept=>{
  store()
  if(kept==null)showToast('This browser could not keep a copy of your old marks.','warning',{label:'Download',fn:()=>download(step.raw)})
 })
}
function download(text){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download='marks-before-update.json';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

// ---------- Reading ----------

const newPart=(label,role,weight,more)=>({id:S.uid('mp-'),label,role,weight,scored:null,total:null,...more})
const presetParts=type=>(R.PRESETS[type]||[]).map(([label,role,weight])=>newPart(label,role,weight))
function newCourse({name,credits=null,type='',subjectId}){
 return{id:S.uid('mc-'),name,credits:num(credits),grade:'',reappear:false,reappearMode:false,chancesUsed:0,chancesTotal:5,locked:false,difficulty:3,plannedRetake:null,
  ...(subjectId&&{subjectId}),...(type&&{type:type==='theoryNoMte'?'theory':type}),attempts:[],attemptsBefore:0,components:presetParts(type)}
}
const newTerm=name=>({id:S.uid('mt-'),name,targetSGPA:null,subjects:[]})
const nextTermName=()=>{
 const last=marksState.semesters.at(-1)?.name,m=last&&/^(.*?)(\d+)(\D*)$/.exec(last)
 return m?m[1]+(+m[2]+1)+m[3]:P.term.current()?.name||'Term '+(marksState.semesters.length+1)
}

function model(){
 const r=rules(),all=everyCourse().map(({term,course})=>{
  const res=R.courseResult(course,cuts(),r),attempt=R.openAttempt(course)
  return{term,course,id:String(course.id),res,credits:course.credits,grade:res.counted,label:res.label,attempt,open:!!attempt||!res.counted}
 })
 const terms=marksState.semesters
 const term=[...terms].reverse().find(t=>all.some(x=>x.term===t&&x.open))||terms.at(-1)||null
 const mine=all.filter(x=>x.term===term)
 const m={r,all,term,mine,tgpa:R.gpa(mine,r),cgpa:R.gpa(all,r),range:R.gpaRange(mine.map(x=>x.attempt?{...x,grade:null}:x),cuts(),r)}
 return{...m,plan:buildPlan(m)}
}
const better=(a,b)=>R.step(a)>=R.step(b)?a:b
function edges(x){
 const b=R.bounds(x.course,x.attempt,cuts(),marksState.rules),kept=R.step(x.grade)>0?x.grade:null
 return{floor:kept?better(kept,b.low):b.low,ceil:kept?better(kept,b.high):b.high}
}
const goalKind=()=>marksState.goalKind||(num(marksState.targetCGPA)!==null&&num(marksState.semesters.at(-1)?.targetSGPA)===null?'cgpa':'tgpa')
const planned=x=>marksState.planWithRetakes!==false&&!x.open&&R.step(x.course.plannedRetake)>R.step(x.grade)?x.course.plannedRetake:null
function buildPlan(m){
 const kind=goalKind(),goal=num(kind==='cgpa'?marksState.targetCGPA:m.term?.targetSGPA)
 const scope=(kind==='cgpa'?m.all:m.mine).filter(x=>x.grade!=='S'),lines=scope.filter(x=>x.open)
 const rows=lines.map(x=>({id:x.id,credits:x.credits,difficulty:x.course.difficulty,...edges(x),pin:x.course.pinnedGoal&&R.step(x.course.goal)>0?x.course.goal:null}))
 const pts=(g,x)=>(R.POINTS[g]||0)*(num(x.credits)||0),credits=scope.reduce((n,x)=>n+(num(x.credits)||0),0)
 const fixed=scope.filter(x=>!x.open).reduce((n,x)=>n+pts(planned(x)||x.grade,x),0)
 const out=R.planTargets(rows,fixed,goal===null?0:goal*credits)
 const top=credits?(fixed+rows.reduce((n,x)=>n+pts(x.ceil,x),0))/credits:null
 const pinned=rows.some(x=>x.pin)
 const aims=Object.fromEntries(rows.map(x=>[x.id,x.pin||(goal===null?null:out.grades[x.id])]))
 return{kind,goal,on:m.term?.planOn!==false,credits,lines,rows,aims,pinned,feasible:goal===null||out.feasible,top,met:credits&&(goal!==null||pinned)?out.points/credits:null,grades:out.grades}
}
const ROLE_ORDER=['ete','practical']
// Papers that still wait for marks, with the need for one target.
const needsOf=(x,target)=>ROLE_ORDER.map(paper=>({paper,...R.need(x.course,x.attempt,paper,target,cuts(),marksState.rules)})).filter(n=>!['no-paper','entered'].includes(n.status))
// An aim can lean on marks that are still open, so it is worked out again with those in full.
const aimNeeds=(x,target)=>needsOf(x,target).map(n=>{
 if(n.status!=='not-reachable-as-assumed')return n
 const expected=Object.fromEntries(R.sitting(x.course,x.attempt,marksState.rules).filter(p=>!R.entered(p)&&p.role!==n.paper).map(p=>[p.id,R.maxOf(p)]))
 const full=R.need(x.course,x.attempt,n.paper,target,cuts(),marksState.rules,expected)
 return['needed','secured'].includes(full.status)?{paper:n.paper,...full,full:n.waiting.map(w=>w.replace(/ is .*$/,'')).join(' and ')}:n
})
const needMarks=n=>n.status==='needed'?fmt(n.marks)+'/'+fmt(n.max):n.status==='secured'?'secured':n.status==='not-reachable-as-assumed'?'not reachable if '+n.waiting.join(' and '):n.status==='blocked'?'blocked':'not reachable'
const targetName=g=>g==='D'?'Pass':g
function ruleText(n){
 if(n.full)return'only with full '+n.full+', '+ruleText({...n,full:''})
 if(n.status==='blocked')return R.checkText(n.blockedBy)
 if(n.status==='secured')return'already met'
 if(n.binding==='30')return n.route==='combined'?'30% rule, ETE + MTE '+METHOD[n.method]:'30% rule, '+(n.paper==='ete'?'ETE alone':'practical')
 return n.binding==='total'?'total of 40':n.target+' starts at '+cuts()[n.target]
}
// The marks a need takes for granted. A maximum equal to the weight is shown beside the score.
const takenFor=n=>{const list=n.full?[]:(n.assumes||[]).filter(a=>!a.includes(' out of '));return list.length?', assumes '+list.join(', '):''}
const waitingFor=x=>R.sitting(x.course,x.attempt,marksState.rules).filter(p=>p.weight>0&&!R.entered(p)).map(p=>p.label)
const failText=x=>{const e=x.attempt?x.res.attempts.find(a=>a.id===x.attempt.id):x.res.first;return e?.status==='fail'&&!e.issues.length?e.checks.filter(c=>c.ok===false).map(R.checkText).join('. '):''}

// ---------- Exams and attendance ----------

const now=()=>new Date()
const isPast=exam=>new Date(exam.date+'T'+(exam.time||'23:59')).getTime()<=now().getTime()
const linkedExam=(kind,id)=>{for(const l of S.links.for(kind,id,LINK))if(l.other.kind==='exam'){const e=S.record('exam',l.other.id);if(e)return e}return null}
const partRole=exam=>exam.mode==='practical'?'practical':'ete'
function linkOf(exam){
 for(const l of S.links.for('exam',exam.id,LINK)){
  if(l.other.kind==='component'){const hit=locatePart(l.other.id);if(hit)return{...hit,kind:'component',id:hit.part.id,linkId:l.id}}
  if(l.other.kind==='attempt'){const hit=locateAttempt(l.other.id);if(hit)return{...hit,kind:'attempt',id:hit.attempt.id,linkId:l.id}}
 }
 return null
}
// One clear partner for an exam that is not linked yet.
function matchOf(exam){
 const courses=everyCourse().filter(({course})=>exam.subjectId&&course.subjectId===exam.subjectId||short(course).toLowerCase()===String(exam.subject||'').toLowerCase())
 const hit=courses.at(-1)
 if(!hit)return null
 if(['improvement','reappear'].includes(exam.cat)){
  const attempt=R.openAttempt(hit.course)
  return attempt&&attempt.papers[partRole(exam)]?{...hit,attempt,kind:'attempt',id:attempt.id}:null
 }
 const kind=String(exam.kind||''),role=kind.startsWith('ca')?'ca':kind==='mid'?'mte':kind==='end'?partRole(exam):null
 const parts=role?hit.course.components.filter(c=>R.roleIn(c)===role):[]
 const part=parts.length===1?parts[0]:role==='ca'?parts.find(c=>new RegExp('\\bca\\s*-?'+kind.slice(2)+'\\b','i').test(c.label))||parts[+kind.slice(2)-1]:null
 return part&&!linkedExam('component',part.id)?{...hit,part,kind:'component',id:part.id}:null
}
const allExams=()=>exams.filter(e=>e.date&&!e.archived&&e.cat!=='competitive')
function examFor(x){
 const ids=x.attempt?[['attempt',x.attempt.id]]:x.course.components.filter(c=>ROLE_ORDER.includes(R.roleIn(c))&&!R.entered(c)).map(c=>['component',c.id])
 for(const[kind,id]of ids){const e=linkedExam(kind,id);if(e)return e}
 return allExams().find(e=>{const m=matchOf(e);return m&&ids.some(([k,id])=>m.kind===k&&same(m.id,id))})||null
}
function attendanceOf(c){
 const own=subjectOf(c),row=(attendanceState.subjects||[]).find(a=>c.subjectId&&a.subjectId===c.subjectId||code(a.name).toLowerCase()===short(c).toLowerCase()||own&&a.subjectId===own.id)
 if(!row)return null
 const total=num(row.currentTotal??row.total)||0,present=(num(row.currentPresent??row.present)||0)+(row.history||[]).filter(h=>h.type==='duty').length
 return total>0?{row,percent:calculateAttendancePercentage(present,total)}:null
}
function suggestAttendance(courseId){
 const hit=locate(courseId),part=hit?.course.components.find(c=>R.roleIn(c)==='attendance'),a=hit&&attendanceOf(hit.course)
 if(!part||!a)return null
 const outOf=num(part.total)||num(part.weight)||0,s=R.suggestAttendance(a.percent,marksState.attendanceTable,outOf)
 return{percent:a.percent,marks:s?s.marks:null,outOf,componentId:part.id,current:R.entered(part)?num(part.scored):null,from:part.source==='attendance'?'attendance':'entered'}
}

// ---------- To confirm ----------

function suggestions(m){
 const out=[],fresh=key=>!S.links.dismissed(key)
 if(m.term){
  const have=new Set(m.all.flatMap(x=>[x.course.subjectId,subjectOf(x.course)?.id]).filter(Boolean))
  for(const s of S.subjects.list())if(!have.has(s.id)&&fresh('marks-subject:'+s.id))out.push({key:'marks-subject:'+s.id,kind:'subject',id:s.id,text:s.code+(s.name?' · '+s.name:''),why:'In your subjects, not in '+m.term.name,accept:'Add'})
 }
 for(const x of m.mine){
  const s=suggestAttendance(x.id)
  if(!s||s.marks===null||s.current===s.marks||s.current!==null&&s.from!=='attendance')continue
  const key='marks-attendance:'+x.id+':'+s.marks
  if(fresh(key))out.push({key,kind:'attendance',id:x.id,text:short(x.course)+' attendance '+fmt(s.marks)+'/'+fmt(s.outOf),why:fmt(s.percent)+'% attended, by your marks table',accept:'Use'})
 }
 for(const e of allExams()){
  const linked=linkOf(e),hit=linked||matchOf(e)
  if(!hit)continue
  const done=hit.kind==='attempt'?R.entered(hit.attempt.papers[partRole(e)]||{}):R.entered(hit.part)
  const what=short(hit.course)+' '+(hit.kind==='attempt'?'retake':hit.part.label)
  if(isPast(e)){if(!done&&fresh('marks-enter:'+e.id))out.push({key:'marks-enter:'+e.id,kind:'enter',id:e.id,text:what+' marks',why:'Exam was '+ui.due(e.date),accept:'Enter marks'})}
  else if(!linked&&fresh('marks-link:'+e.id))out.push({key:'marks-link:'+e.id,kind:'link',id:e.id,text:what,why:(e.name||e.subject+' exam')+' on '+ui.date(e.date)+' looks like this paper',accept:'Link'})
 }
 return out
}
const typeOfSubject=s=>R.PRESETS[s?.type]?s.type:'theory'
const fromSubject=s=>newCourse({name:s.code+(s.name?': '+s.name:''),credits:s.credits,type:R.PRESETS[s.type]?s.type:'',subjectId:s.id})
const accept={
 subject(id){const s=S.subjects.get(id),m=model();if(s&&m.term)change(s.code+' added to '+m.term.name,()=>{m.term.subjects.push(fromSubject(s))})},
 attendance(id){
  const s=suggestAttendance(id)
  if(s&&s.marks!==null)edit(id,'attendance '+fmt(s.marks)+'/'+fmt(s.outOf),c=>{const p=c.components.find(x=>x.id===s.componentId);Object.assign(p,{scored:s.marks,total:s.outOf,source:'attendance'});if(!(num(p.total)>0))p.total=s.outOf})
 },
 enter:id=>openEntry(id),
 link(id){const e=S.record('exam',id),hit=e&&matchOf(e);if(hit)linkExam(id,{kind:hit.kind,id:hit.id})}
}
const linkExam=(examId,target)=>{const r=S.links.add(LINK,{kind:'exam',id:examId},target,{message:'Exam linked'});draw();return r}
const adjust={
 subject:id=>{const s=S.subjects.get(id),t=model().term;if(!s||!t)return;drafts[t.id]={name:s.code+(s.name?': '+s.name:''),credits:s.credits??'',type:typeOfSubject(s)};openTerm(t);focusSoon('[data-add="'+CSS.escape(t.id)+'"] [name=name]')},
 attendance:id=>focusScore('comp:'+suggestAttendance(id)?.componentId),
 enter:(id,el)=>pickPart(el,id),
 link:(id,el)=>pickPart(el,id)
}
// Lists every paper an exam can stand for.
function pickPart(anchor,examId){
 const items=model().all.filter(x=>x.open||x===model().all.at(-1)).flatMap(x=>[...x.course.components.filter(c=>R.roleIn(c)!=='attendance').map(c=>({label:short(x.course)+' '+c.label,run:()=>linkExam(examId,{kind:'component',id:c.id})})),
  ...(x.attempt?[{label:short(x.course)+' retake',run:()=>linkExam(examId,{kind:'attempt',id:x.attempt.id})}]:[])])
 ui.menu(anchor,items.length?items:[{label:'Add a course first',disabled:true,run(){}}],'Link this exam to')
}

// ---------- View state ----------

const opened=new Set(innerWidth>760?['ledger']:[]),drafts={},errors={}
let moved=[],news='',allTips=false,pressed=false,stale=false,back=null
const openTerm=t=>{opened.add('ledger');opened.add('term-'+t.id);opened.delete('shut-'+t.id);draw()}
const focusSoon=selector=>{draw();setTimeout(()=>{const el=host.querySelector(selector);if(el instanceof HTMLElement){el.focus();el.scrollIntoView({block:'center'});if(el instanceof HTMLInputElement)el.select()}})}
function focusScore(key){
 const[kind,id]=key.split(':'),hit=kind==='comp'?locatePart(id):locateAttempt(id)
 if(!hit)return false
 openTerm(hit.term);focusSoon('[data-score="'+CSS.escape(key)+'"]')
 return true
}

// ---------- Parts of the page ----------

const doButton=(label,act,id,options={})=>K.button(label,{...options,attrs:{'data-do':act,'data-id':id==null?false:id,...options.attrs}})
const tone=label=>label==='Actual'?'good':label==='Est.'?'auto':''
const credited=g=>g.text.replace('so far, ','')
const badge=label=>K.badge(label,tone(label))

function startHtml(){
 const list=S.subjects.list()
 return K.panel(
  '<form class="f07-start" data-start><p class="fx-note">Pick this term\'s courses. You can change anything later.</p><label class="f07-field"><span>Term name</span><input class="fx-input" name="term" maxlength="60" value="'+esc(nextTermName())+'"></label>'+
  (list.length?'<div class="f07-ticks">'+list.map(s=>'<div class="f07-tick" data-id="'+esc(s.id)+'"><label><input type="checkbox" name="on" checked><span><b>'+esc(s.code)+'</b>'+(s.name?' '+esc(s.name):'')+'</span></label><span class="f07-unit"><input class="fx-input" name="credits" inputmode="decimal" aria-label="Credits for '+esc(s.code)+'" placeholder="Credits" value="'+esc(s.credits??'')+'"><span class="fx-note" aria-hidden="true">credits</span></span>'+typeSelect(typeOfSubject(s),'Course type for '+s.code)+'</div>').join('')+'</div>'
   :'<p class="fx-note">You have no saved subjects yet. Start the term, then type each course.</p>')+
  '<div class="fx-actions"><button class="fx-btn primary" type="submit"><span>Start term</span></button>'+doButton('Paste portal marks','paste')+'</div></form>',{title:'Start with this term',cls:'f07-first'})
}
const typeSelect=(value,label,name='type')=>'<select class="fx-input" name="'+name+'" aria-label="'+esc(label)+'">'+TYPES.map(([v,l])=>'<option value="'+v+'"'+(v===value?' selected':'')+'>'+l+'</option>').join('')+'</select>'

function nextNeed(m){
 const open=(m.plan.kind==='cgpa'?m.plan.lines:m.mine.filter(x=>x.open)).map(x=>({x,exam:examFor(x),needs:aimNeeds(x,m.plan.aims[x.id]||'D')})).filter(o=>o.needs.length)
 const rank=o=>o.exam&&!isPast(o.exam)?o.exam.date:'9999'
 return open.sort((a,b)=>rank(a).localeCompare(rank(b))||(b.needs[0].marks??1e3)/(b.needs[0].max||1)-(a.needs[0].marks??1e3)/(a.needs[0].max||1))[0]||null
}
function nextHtml(m){
 const o=nextNeed(m)
 if(!o){
  const broken=m.mine.find(x=>x.res.issues.length&&!x.course.grade)
  if(!m.mine.length)return'<p class="f07-say">Add your courses to see what each paper needs.</p>'
  if(broken)return'<p class="f07-say">'+esc(short(broken.course))+' needs one fix before it can be worked out.</p><p class="fx-note">'+esc(broken.res.issues.map(R.issueText).join('. '))+'</p>'
  return'<p class="f07-say">'+(m.mine.some(x=>x.open)?'No end-term paper is left to plan. Other marks are still missing.':'Every course in '+esc(m.term.name)+' has a grade.')+'</p>'
 }
 const aim=m.plan.aims[o.x.id],n=o.needs[0],pass=needsOf(o.x,'D').find(p=>p.paper===n.paper),name=esc(short(o.x.course))+' '+paperName(n.paper)
 const goal=aim&&aim!=='D'?' for '+esc(aim):' to pass'
 const line=n.status==='needed'?name+' needs <b>'+needMarks(n)+'</b>'+goal:n.status==='secured'?name+' already has '+(aim&&aim!=='D'?esc(aim):'its pass'):name+' is '+esc(needMarks(n))+goal
 return'<p class="f07-kicker">'+(o.exam&&!isPast(o.exam)?'Next paper, '+esc(ui.date(o.exam.date)):'What you need next')+'</p><p class="f07-say">'+line+'</p><p class="fx-note">'+esc(ruleText(n)[0].toUpperCase()+ruleText(n).slice(1))+
  (n.assumes?.length?'. Assumes '+esc(n.assumes.join(', ')):'')+(aim&&aim!=='D'&&pass&&pass.status==='needed'?'. Pass needs '+needMarks(pass)+', '+esc(ruleText(pass)):'')+'</p>'
}
function standHtml(m){
 const{tgpa,cgpa,range,plan}=m,goal=plan.goal
 const text='TGPA so far '+tgpa.display+' '+tgpa.label+', '+tgpa.text
 const cg=marksState.semesters.length>1||plan.kind==='cgpa'
 return K.panel('<div class="f07-now">'+K.dial({value:(tgpa.value||0)/10,text:tgpa.display,sub:'TGPA so far',label:text,marks:plan.kind==='tgpa'&&goal!==null?[Math.min(1,goal/10)]:[],size:164})+
  '<div class="f07-next">'+nextHtml(m)+
  '<div class="f07-figures"><div class="fx-stat"><small>'+esc(m.term?.name||'')+' TGPA</small><strong>'+esc(tgpa.display)+'</strong><span>'+(tgpa.graded||tgpa.credits?badge(tgpa.label)+' '+esc(credited(tgpa)):'No credits yet')+'</span>'+(tgpa.unknown?'<span class="fx-warn">'+plural(tgpa.unknown,'course')+' without credits left out</span>':'')+'</div>'+
  (cg?'<div class="fx-stat"><small>CGPA</small><strong>'+esc(cgpa.display)+'</strong><span>'+badge(cgpa.label)+' '+esc(credited(cgpa))+'</span></div>':'')+'</div></div>'+
  '<div class="f07-goal"><div class="f07-goalrow"><span>Goal</span>'+K.seg('goal',[{id:'tgpa',label:'TGPA'},{id:'cgpa',label:'CGPA'}],plan.kind,'Goal type')+'<input class="fx-input" data-goalvalue inputmode="decimal" autocomplete="off" aria-label="'+(plan.kind==='cgpa'?'CGPA':'TGPA')+' goal out of 10" placeholder="None" value="'+esc(goal??'')+'"></div>'+
  (range.low!==null?'<div class="f07-range">'+K.meter({value:range.low,planned:range.high-range.low,target:plan.kind==='tgpa'&&goal!==null?goal:0,max:10,label:'TGPA for this term can end between '+range.low.toFixed(2)+' and '+range.high.toFixed(2)})+'<p class="fx-note">'+(range.high-range.low<.005?'TGPA for this term is settled at '+R.showGpa(range.low,m.r):'This term can end between <b>'+R.showGpa(range.low,m.r)+'</b> and <b>'+R.showGpa(range.high,m.r)+'</b>')+'</p></div>':'')+'</div></div>',{cls:'f07-stand'})
}

function migrationHtml(m){
 const g=marksState.migration
 if(!g||g.seen)return''
 const live=(g.rows||[]).map(row=>({row,hit:locate(row.courseId)})).filter(x=>x.hit)
 const custom=marksState.cutoffsSource==='custom',old=m.all.filter(x=>x.course.attemptsReview)
 return K.panel('<p class="fx-note">'+(custom?'Your own grade bands were kept. They differ from the LPU bands'+(marksState.cutoffsFilled?.length?', and '+esc(marksState.cutoffsFilled.join(', '))+' was filled from LPU':'')+'.':'Grade bands now follow LPU, and every pass is checked against the 40 and 30% rules.')+' Your marks and actual grades did not change.</p>'+
  (live.length?'<ul class="fx-list f07-changed">'+live.map(({row,hit})=>'<li class="fx-row"><b class="f07-code">'+esc(short(hit.course))+'</b><span class="f07-shift">'+esc(row.was||'—')+' → '+esc(row.now||'—')+'</span><span class="grow fx-note">'+esc(row.why)+'</span></li>').join('')+'</ul>':'')+
  (old.length?'<ul class="fx-list f07-old">'+old.map(x=>'<li class="fx-row"><span class="grow"><b>'+esc(short(x.course))+'</b> had '+plural(x.course.attemptsBefore,'earlier attempt')+' recorded. This counts towards F once you confirm it.</span><div class="fx-actions">'+doButton('Confirm','before:yes',x.id,{small:true})+doButton('Change','details',x.id,{small:true,kind:'quiet'})+'</div></li>').join('')+'</ul>':'')+
  '<div class="fx-actions">'+doButton('Got it','seen',null,{kind:'primary'})+(custom?doButton('Use LPU bands','lpuAll')+doButton('Compare bands','bands'):marksState.cutoffsBefore?.cutoffs?doButton('Use my old bands','oldBands'):'')+'</div>',
  {title:live.length?plural(live.length,'estimate')+' changed':'Grade rules updated',cls:'f07-review'})
}

function tipsHtml(m){
 const list=suggestions(m)
 if(!list.length)return''
 const shown=allTips?list:list.slice(0,3),subs=list.filter(x=>x.kind==='subject')
 return'<section class="f07-tips fx-proposed" aria-label="To confirm"><header><h3>To confirm</h3>'+(subs.length>1?doButton('Add all '+subs.length+' courses','tipAll',null,{small:true}):'')+'</header><ul class="fx-list">'+
  shown.map(t=>'<li class="fx-row" data-id="'+esc(t.key)+'"><div class="grow"><span class="title">'+esc(t.text)+'</span><span class="fx-note">'+esc(t.why)+'</span></div><div class="fx-actions">'+
   doButton(t.accept,'tip:accept',t.key,{small:true})+doButton('Edit','tip:edit',t.key,{small:true,kind:'quiet'})+doButton('Dismiss','tip:dismiss',t.key,{small:true,kind:'quiet'})+'</div></li>').join('')+'</ul>'+
  (list.length>3?doButton(allTips?'Show fewer':'Show all '+list.length,'tipMore',null,{small:true,kind:'quiet flush'}):'')+'</section>'
}

function lineHtml(m,x){
 const{plan}=m,aim=plan.aims[x.id],pin=x.course.pinnedGoal,issue=x.res.issues[0],exam=examFor(x),shown=aim||'D',needs=issue?[]:aimNeeds(x,shown),stuck=failText(x)
 const at=R.step(shown),name=esc(short(x.course))
 const text=issue?'<span class="fx-warn">'+esc(R.issueText(issue))+'</span> '+doButton('Fix','fix',x.id,{small:true})
  :stuck?'<span class="fx-warn">Will be E. '+esc(stuck)+'</span>'
  :needs.length?needs.map(n=>'<span class="f07-need"><b class="'+(n.status==='needed'||n.status==='secured'?'':'fx-warn')+'">'+paperName(n.paper)+' '+esc(needMarks(n))+'</b> <small title="'+esc(ruleText(n)+takenFor(n))+'">'+esc(ruleText(n)+takenFor(n))+'</small></span>').join('')
  :'<span class="fx-note">Waiting for '+esc(waitingFor(x).join(', '))+'</span>'
 return'<li class="f07-line" data-id="'+esc(x.id)+'"><div class="f07-who"><button type="button" class="f07-link" data-open="mark:'+esc(x.id)+'">'+name+'</button><small>'+esc([longName(x.course),x.attempt?x.attempt.kind:'',exam?ui.date(exam.date):''].filter(Boolean).join(' · '))+'</small></div>'+
  '<div class="f07-aim" role="group" aria-label="Aim for '+name+'">'+K.button('−',{small:true,attrs:{'data-do':'aim:down','data-id':x.id,'aria-label':'Lower the aim for '+name,disabled:at<=1}})+
  '<span>'+(aim?'aim <b>'+esc(aim)+'</b>':'<b>Pass</b>')+'</span>'+K.button('+',{small:true,attrs:{'data-do':'aim:up','data-id':x.id,'aria-label':'Raise the aim for '+name,disabled:at>=7}})+'</div>'+
  '<div class="f07-text">'+text+'</div><div class="f07-tail">'+(pin?doButton('Held','aim:free',x.id,{small:true,kind:'quiet',attrs:{'aria-label':'Stop holding '+name+' at '+aim,title:'Let the plan choose this aim'}}):'')+doButton('Why','why',x.id,{small:true,kind:'quiet',attrs:{'aria-label':'Why '+name+' needs this'}})+'</div></li>'
}
const examOrder=(a,b)=>(examFor(a)?.date||'9999').localeCompare(examFor(b)?.date||'9999')
function planHtml(m){
 const{plan}=m,unit=plan.kind==='cgpa'?'CGPA':'TGPA'
 if(!m.all.length)return''
 if(!plan.on)return K.panel('<p class="fx-note">The plan is off. Need chips stay in the ledger.</p>',{title:'Plan',actionsHtml:doButton('Turn plan on','planOn',null,{small:true}),cls:'f07-plan off'})
 const lines=[...plan.lines].sort(examOrder),options=retakes(m)
 if(!lines.length&&!options.length&&!(marksState.scenarios||[]).length)return''
 const floor=n=>Math.floor(n*100+1e-7)/100
 const reach=plan.goal===null?'':plan.top!==null&&plan.goal>plan.top+1e-9?'<p class="f07-reach fx-warn">Highest possible is '+floor(plan.top).toFixed(2)+' '+doButton('Use '+floor(plan.top).toFixed(2),'useTop',String(floor(plan.top)),{small:true})+'</p>'
  :!plan.feasible?'<p class="f07-reach fx-warn">The aims you hold stop the plan at '+R.showGpa(plan.met,m.r)+'. Reset them to reach '+fmt(plan.goal)+'.</p>':''
 return K.panel(
  reach+
  (lines.length?'<ul class="f07-lines">'+lines.map(x=>lineHtml(m,x)).join('')+'</ul>':'<p class="fx-note">Every course has a grade.</p>')+
  (moved.length?'<p class="f07-moved" role="status">'+moved.map(x=>esc(x.code)+' aim '+esc(x.from)+' → '+esc(x.to)).join(' · ')+'</p>':'')+
  '<div class="f07-foot"><p>'+(plan.met!==null?'If every aim is met, '+unit+' is <b>'+R.showGpa(plan.met,m.r)+'</b>':lines.length?'Set a goal above to give each course an aim.':'')+'</p><div class="fx-actions">'+
  (plan.pinned?doButton('Reset aims','aim:reset',null,{small:true}):'')+doButton('Set all aims','aimAll',null,{small:true,kind:'quiet'})+doButton('Save plan','savePlan',null,{small:true,kind:'quiet'})+doButton('Turn plan off','planOff',null,{small:true,kind:'quiet'})+'</div></div>'+
  retakeHtml(m,options)+savedHtml(m),{title:'Plan',actionsHtml:'<p class="f07-news" role="status"'+(news?' title="'+esc(news)+'"':'')+'>'+esc(news)+'</p>',cls:'f07-plan'})
}
function retakes(m){
 const min=num(marksState.improveThreshold)??7
 const rows=m.all.map(x=>({courseId:x.id,credits:x.credits,grade:x.grade,course:x.course,x,eligible:!x.open&&!x.course.locked&&(R.POINTS[x.grade]??10)<min&&x.res.used<x.res.allowed}))
 return R.retakeOptions(rows,num(marksState.targetCGPA),cuts(),marksState.rules)
}
function retakeHtml(m,options){
 if(!options.length)return''
 return'<details data-key="retakes"'+(opened.has('retakes')?' open':'')+'><summary>Improve an old grade <span class="fx-note">'+plural(options.length,'course')+'</span></summary><ul class="fx-list">'+options.map(o=>{
  const{course}=locate(o.courseId)
  return'<li class="fx-row" data-id="'+esc(o.courseId)+'"><div class="grow"><span class="title">'+esc(short(course))+' '+esc(o.from)+' → '+esc(o.to)+'</span><span class="fx-note">CGPA +'+o.gain.toFixed(2)+(o.reaches?', reaches your CGPA goal alone':'')+'</span></div><label class="f07-inline"><span>Plan a retake for</span><select class="fx-input" data-retake="'+esc(o.courseId)+'"><option value="">None</option>'+o.steps.map(s=>'<option value="'+esc(s.grade)+'"'+(course.plannedRetake===s.grade?' selected':'')+'>'+esc(s.grade)+' (+'+s.gain.toFixed(2)+')</option>').join('')+'</select></label></li>'
 }).join('')+'</ul><label class="f07-check"><input type="checkbox" data-retakesOn'+(marksState.planWithRetakes!==false?' checked':'')+'><span>Count planned retakes in the plan</span></label></details>'
}
function savedValue(m,plan){
 const rows=m.all.map(x=>({credits:x.credits,grade:plan.grades?.[x.id]||x.grade,label:'Est.'}))
 return R.gpa(rows,m.r)
}
function savedHtml(m){
 const list=marksState.scenarios||[]
 if(!list.length)return''
 return'<details data-key="saved"'+(opened.has('saved')?' open':'')+'><summary>Saved plans <span class="fx-note">'+list.length+'</span></summary><ul class="fx-list">'+list.map(p=>{
  const ids=Object.keys(p.grades||{}),gone=ids.filter(id=>!locate(id)),diff=ids.filter(id=>{const x=m.all.find(y=>y.id===id);return x&&x.grade!==p.grades[id]}).length
  const names=gone.map(id=>p.names?.[id]).filter(Boolean)
  return'<li class="fx-row" data-id="'+esc(p.id)+'"><div class="grow"><button type="button" class="f07-link title" data-edit="markplan:'+esc(p.id)+':name">'+esc(p.name)+'</button><span class="fx-note">CGPA '+savedValue(m,p).display+' with '+plural(diff,'changed grade')+(gone.length?'. '+(names.length?esc(names.join(', ')):plural(gone.length,'course'))+' was deleted':'')+'</span></div><div class="fx-actions">'+doButton('Use as aims','plan:use',p.id,{small:true})+doButton('Delete','plan:remove',p.id,{small:true,kind:'quiet'})+'</div></li>'
 }).join('')+'</ul></details>'
}

// ---------- Ledger ----------

// A maximum the student never typed is the weight standing in for it, so it reads as assumed before and after entry.
const maxGuess=paper=>!(num(paper.total)>0)||!!paper.totalAssumed
const maxSuffix=(paper,max)=>!max?'':maxGuess(paper)?'<span class="f07-max guess" title="Assumed from the weight. If the paper is out of another number, type it like 15/40">/'+fmt(max)+'</span>':'<span class="f07-max">/'+fmt(max)+'</span>'
const scoreLabel=(text,paper,max)=>text+(max&&maxGuess(paper)?', out of '+fmt(max)+' assumed':'')
const scoreField=(key,paper,label,places)=>'<span class="f07-score"><input class="fx-input" data-score="'+esc(key)+'" inputmode="decimal" autocomplete="off" aria-label="'+esc(label)+'" placeholder="–" value="'+esc(errors[key]?.text??(R.entered(paper)?fmt(num(paper.scored)):paper.scored??''))+'"'+(errors[key]?' aria-invalid="true"':'')+'>'+places+'</span>'+(errors[key]?'<small class="st-error" role="alert">'+esc(errors[key].why)+'</small>':'')
function partHtml(x,c,fixing){
 const role=R.roleIn(c),legacy=x.course.firstAttempt==='not-stored'&&ROLE_ORDER.includes(role)
 const shown=legacy?{...c,scored:null,total:null}:c,exam=linkedExam('component',c.id),max=num(shown.total)??num(c.weight)
 const assumed=R.entered(shown)&&!!c.totalAssumed,a=role==='attendance'?suggestAttendance(x.id):null
 const blank=num(c.weight)===null
 return'<div class="f07-part" data-ref="component:'+esc(c.id)+'"><span class="f07-partname">'+esc(c.label)+'</span>'+
  scoreField('comp:'+c.id,shown,scoreLabel(short(x.course)+' '+c.label+' score',shown,max),maxSuffix(shown,max))+
  '<div class="fx-meta">'+(fixing||blank?'<label class="f07-weight"><input class="fx-input" data-weight="'+esc(c.id)+'" inputmode="decimal" autocomplete="off" aria-label="'+esc(short(x.course)+' '+c.label)+' weight" value="'+esc(c.weight??'')+'"><span>% weight</span></label>':'<span>'+fmt(num(c.weight)||0)+'%</span>')+
  (assumed?'<button type="button" class="f07-mini warn" data-do="max" data-id="'+esc(c.id)+'">max assumed</button>':'')+
  (c.source==='attendance'?'<span>From attendance</span>':'')+
  (legacy?'<span>First sitting not stored</span>':'')+
  (a?(num(marksState.attendanceTable?.length)?'<span>'+fmt(a.percent)+'% attended</span>':'<button type="button" class="f07-mini" data-do="table" aria-label="'+fmt(a.percent)+'% attended. Set your attendance marks table">'+fmt(a.percent)+'% attended · Set table</button>'):'')+
  (exam?'<span class="f07-exam"><button type="button" class="f07-mini" data-open="exam:'+esc(exam.id)+'">'+esc(ui.date(exam.date))+'</button><button type="button" class="f07-mini" data-unlink="'+esc(S.links.for('component',c.id,LINK)[0]?.id)+'" aria-label="Unlink the '+esc(c.label)+' exam">Unlink</button></span>':'')+'</div></div>'
}
function chipsHtml(x){
 if(x.res.issues.some(i=>i.code!=='cutoffs-invalid'))return''
 return ROLE_ORDER.map(paper=>{
  const list=R.TARGETS.map(g=>({g,...(needsOf(x,g).find(n=>n.paper===paper)||{status:'none'})})).filter(n=>n.status!=='none')
  if(!list.length)return''
  const done=list.filter(n=>n.status==='secured').at(-1),need=list.filter(n=>n.status==='needed'),out=list.filter(n=>!['secured','needed'].includes(n.status))
  const chip=(n,label,sub)=>'<button type="button" class="fx-chip tall f07-chip'+(x.course.goal===n.g&&x.course.pinnedGoal?' on':'')+'" data-do="chip:'+paper+':'+esc(n.g)+'" data-id="'+esc(x.id)+'"><b>'+label+'</b><small>'+esc(sub)+'</small></button>'
  return'<div class="f07-chips" role="group" aria-label="'+paperName(paper)+' marks needed for '+esc(short(x.course))+'"><span class="f07-paper">'+paperName(paper)+'</span>'+
   (done?chip(done,targetName(done.g)+' secured','already met'):'')+need.map(n=>chip(n,targetName(n.g)+' '+needMarks(n),n.binding==='cutoff'?'total '+fmt(n.floor):ruleText(n))).join('')+
   (out.length?out.length===list.length&&out[0].status==='blocked'?chip(out[0],'Cannot pass',ruleText(out[0])):chip(out[0],need.length||done?'+'+out.length+' out of reach':'Pass not reachable',out[0].status==='not-reachable-as-assumed'?'if '+out[0].waiting.join(' and '):'even with full marks'):'')+'</div>'
 }).join('')
}
function issueHtml(x){
 const c=x.course
 return x.res.issues.map(i=>{
  const row=(text,actions)=>'<div class="f07-issue" data-issue="'+i.code+'"><p>'+esc(text)+'</p><div class="fx-actions">'+actions+'</div></div>'
  const pick=(label,act)=>doButton(label,act,c.id,{small:true})
  if(i.code==='no-components')return row('What kind of course is '+short(c)+'?',TYPES.map(([v,l])=>pick(l,'type:'+v)).join(''))
  if(i.code==='role-unclear')return i.ids.map(id=>{const p=c.components.find(y=>same(y.id,id));return row('Which paper is "'+p.label+'"?',[['practical','End-term practical'],['ete','End-term theory'],['ca','Continuous marks']].map(([r,l])=>doButton(l,'role:'+r,p.id,{small:true})).join(''))}).join('')
  if(i.code==='no-end-paper')return row('Which component is the end-term paper?',c.components.map(p=>doButton(p.label,'role:'+(c.type==='practical'?'practical':'ete'),p.id,{small:true})).join('')+pick('Add one','parts'))
  if(i.code==='type-mismatch')return row('This is saved as '+(TYPE_NAMES[c.type]||c.type)+', but its papers differ.',(i.have?pick('Make it '+TYPE_NAMES[i.have],'retype:'+i.have):'')+pick('Edit components','parts'))
  if(i.code==='weights-not-100')return row((i.blank?'Type '+(i.blank===1?'the blank weight':'the '+i.blank+' blank weights')+'. ':'')+'Weights add to '+fmt(i.total)+' of 100.',(i.blank?'':pick('Fix','weights'))+(copyFrom(c).length?pick('Copy weights from','copy'):''))
  return row('Grade bands are out of order at '+i.grades.join(' and ')+', so estimates are paused.',pick('Fix bands','bands'))
 }).join('')
}
const copyFrom=c=>everyCourse().filter(x=>x.course!==c&&!R.courseIssues(x.course,cuts()).some(i=>i.code!=='cutoffs-invalid')&&(!R.courseType(c)||R.courseType(x.course)===R.courseType(c)))
function verdictHtml(x){
 const{res,course:c}=x,stuck=failText(x),parts=[]
 const by=id=>id==='first'?res.first:res.attempts.find(a=>a.id===id)
 if(res.from&&!c.grade){
  const e=by(res.from),bad=e.checks.filter(k=>k.ok===false)
  parts.push(...(bad.some(k=>k.id==='total-40')?[]:['Total '+fmt(res.total)]),...bad.map(R.checkText))
  if(res.estimate==='F')parts.push('F is based on your limit of '+plural(res.allowed,'attempt'))
 }
 if(stuck&&x.open)parts.push('Will be E. '+stuck)
 if(c.grade&&res.estimate&&res.estimate!==c.grade)parts.push(ZERO.includes(c.grade)&&!ZERO.includes(res.estimate)&&res.from!=='first'?'Est. '+res.estimate+' after '+(c.attempts.find(a=>a.id===res.from)?.kind||'retake')+'. Enter the published grade to count it':'Marks suggest '+res.estimate)
 if(num(c.credits)===null)parts.push('Credits are missing, so it is left out of TGPA')
 return parts.length?'<p class="fx-note f07-verdict">'+esc(parts.join('. '))+'</p>':''
}
function attemptsHtml(x){
 const c=x.course,list=c.attempts||[],counts=x.res.from
 if(!list.length)return''
 const n={reappear:0,improvement:0},multi=list.length>0
 const row=(id,title,e,fields,tail)=>'<li class="f07-attempt" '+(id==='first'?'':'data-ref="attempt:'+esc(id)+'"')+'><div class="f07-atname"><b>'+title+'</b>'+(multi&&counts===id?K.badge('Counts','good'):'')+'<span class="fx-note">'+(e.grade?'≈ '+esc(e.grade)+', total '+fmt(e.total):'Pending')+'</span></div>'+fields+tail+'</li>'
 return'<ol class="f07-attempts">'+row('first','First sitting',x.res.first,'','')+list.map(a=>{
  const e=x.res.attempts.find(y=>y.id===a.id),title=(a.kind==='reappear'?'Reappear ':'Improvement ')+(++n[a.kind]),exam=linkedExam('attempt',a.id)
  const parts=R.sitting(c,a,marksState.rules).filter(p=>p.retake)
  return row(a.id,title,e,'<div class="f07-papers">'+parts.map(p=>'<div class="f07-part"><span class="f07-partname">'+paperName(p.role)+' <small>'+fmt(p.weight)+'%</small></span>'+scoreField('att:'+a.id+':'+p.role,p,scoreLabel(short(c)+' '+title+' '+paperName(p.role)+' score',p,R.maxOf(p)),maxSuffix(p,R.maxOf(p)))+
    (R.entered(p)&&p.totalAssumed?'<small class="fx-warn">Max assumed. Type it like 40/100</small>':'')+(parts.length>1&&!R.entered(p)&&firstPaper(c,p.role)?'<button type="button" class="f07-mini" data-do="samePaper:'+p.role+'" data-id="'+esc(a.id)+'">Same as first sitting</button>':'')+'</div>').join('')+'</div>',
   '<div class="fx-actions">'+(exam?'<button type="button" class="f07-mini" data-open="exam:'+esc(exam.id)+'">'+esc(ui.date(exam.date))+'</button>':'')+doButton('Delete','dropAttempt',a.id,{small:true,kind:'quiet',attrs:{'aria-label':'Delete '+title+' for '+short(c)}})+'</div>')
 }).join('')+'</ol>'
}
const firstPaper=(c,role)=>{if(c.firstAttempt==='not-stored')return null;const p=c.components.find(y=>R.roleIn(y)===role);return p&&R.entered(p)?p:null}
function gradeHtml(x){
 const c=x.course,name=short(c),est=x.res.estimate
 return'<div class="f07-grade">'+(x.label==='Pending'?'':badge(x.label))+'<select class="fx-input" data-grade="'+esc(c.id)+'" aria-label="Grade for '+esc(name)+'"><option value="">'+(est?'≈ '+esc(est):'Pending')+'</option><optgroup label="Actual grade">'+GRADES.map(g=>'<option value="'+esc(g)+'"'+(c.grade===g?' selected':'')+'>'+esc(g)+'</option>').join('')+'</optgroup></select></div>'
}
function courseHtml(x){
 const c=x.course,fixing=x.res.issues.some(i=>i.code==='weights-not-100'),name=short(c),long=longName(c)
 const fails=ZERO.includes(x.grade)||!!failText(x)
 return'<article class="f07-course" data-ref="mark:'+esc(c.id)+'" data-id="'+esc(c.id)+'" tabindex="-1" aria-label="'+esc(name)+'"><header><button type="button" class="f07-grip" data-handle aria-label="Move '+esc(name)+'. Alt and arrow keys also move it">⠿</button><div class="f07-name"><button type="button" class="f07-link" data-edit="mark:'+esc(c.id)+':name" title="Rename">'+esc(name)+(long?' <span>'+esc(long)+'</span>':'')+'</button></div>'+
  '<div class="f07-credits"><button type="button" class="f07-mini'+(num(c.credits)===null?' warn':'')+'" data-edit="mark:'+esc(c.id)+':credits" aria-label="Credits for '+esc(name)+'">'+(num(c.credits)===null?'Add credits':plural(num(c.credits),'credit'))+'</button></div>'+gradeHtml(x)+
  K.button('More',{small:true,kind:'quiet',attrs:{'data-more':'mark:'+c.id,'aria-label':'More for '+name}})+'</header>'+
  issueHtml(x)+(c.attemptsReview?'<div class="f07-issue"><p>'+esc(name)+' had '+plural(c.attemptsBefore,'attempt')+' recorded before. Is that right?</p><div class="fx-actions">'+doButton('Confirm','before:yes',c.id,{small:true})+doButton('Change','details',c.id,{small:true})+'</div></div>':'')+
  (c.components.length?'<div class="f07-parts">'+c.components.map(p=>partHtml(x,p,fixing)).join('')+'</div>':'')+
  verdictHtml(x)+(x.open?chipsHtml(x):'')+attemptsHtml(x)+
  (!x.attempt&&(x.grade||fails)&&x.grade!=='S'&&c.components.some(p=>ROLE_ORDER.includes(R.roleIn(p)))?'<div class="fx-actions">'+doButton('Add attempt','attempt',c.id,{small:true,kind:'quiet flush',iconName:'plus'})+(fails&&S.replaced.has('F05')?doButton('Add reappear exam','reexam',c.id,{small:true,kind:'quiet'}):'')+'</div>':'')+'</article>'
}
function termHtml(m,t){
 const rows=m.all.filter(x=>x.term===t),g=R.gpa(rows,m.r),current=t===m.term,open=current?!opened.has('shut-'+t.id):opened.has('term-'+t.id),d=drafts[t.id]||{}
 const missing=S.subjects.list().filter(s=>!m.all.some(x=>x.course.subjectId===s.id||subjectOf(x.course)?.id===s.id)&&!S.links.dismissed('marks-subject:'+s.id))
 return'<details class="f07-term" data-ref="term:'+esc(t.id)+'" data-term="'+esc(t.id)+'"'+(open?' open':'')+'><summary><span class="f07-termname">'+esc(t.name)+'</span><span class="fx-note">'+(rows.length?'TGPA '+g.display+' · '+esc(g.label)+' · '+esc(credited(g)):'No courses yet')+'</span></summary>'+
  '<div class="f07-termbar">'+K.button('Rename term',{small:true,kind:'quiet flush',attrs:{'data-edit':'term:'+t.id+':name'}})+K.button('More',{small:true,kind:'quiet',attrs:{'data-more':'term:'+t.id,'aria-label':'More for '+t.name}})+'</div>'+
  '<div class="f07-courses" data-list="'+esc(t.id)+'">'+rows.map(courseHtml).join('')+'</div>'+
  '<form class="f07-add" data-add="'+esc(t.id)+'"><input class="fx-input" name="name" autocomplete="off" maxlength="120" aria-label="New course name" placeholder="CSE205: Data Structures" value="'+esc(d.name||'')+'"><input class="fx-input" name="credits" inputmode="decimal" autocomplete="off" aria-label="Credits" placeholder="Credits" value="'+esc(d.credits??'')+'">'+typeSelect(d.type||'theory','Course type')+'<button class="fx-btn" type="submit"><span>Add course</span></button><small class="st-error" role="alert">'+esc(d.error||'')+'</small></form>'+
  (current&&missing.length?'<div class="f07-quick"><span class="fx-note">From your subjects</span>'+missing.map(s=>doButton(s.code,'quick',s.id,{small:true,kind:'quiet',iconName:'plus'})).join('')+'</div>':'')+'</details>'
}
function ledgerHtml(m){
 const r=m.r,name=(k,v)=>RULES.find(x=>x[0]===k)[2].find(o=>same(o[0],v))[1].toLowerCase()
 return'<details class="f07-ledger" data-ledger'+(opened.has('ledger')?' open':'')+'><summary><h3>Ledger</h3><span class="fx-note">'+plural(m.all.length,'course')+' in '+plural(marksState.semesters.length,'term')+'</span></summary>'+
  [...marksState.semesters].reverse().map(t=>termHtml(m,t)).join('')+
  '<p class="fx-note f07-rulesline">Estimates use ETE + MTE '+METHOD[r.combinedMethod]+', '+(r.boundary==='exact'?'exact totals':'rounded totals')+', '+(r.retake30==='apply'?'the 30% rule on retakes':'no 30% rule on retakes')+(m.all.some(x=>R.courseType(x.course)==='theory_practical')?', MTE weight on a practical retake '+(r.practicalRetakeMte==='spread'?'shared by both papers':'moved to the ETE'):'')+', F after '+plural(r.attemptsAllowed,'attempt')+', and GPA '+name('gpaDisplay',r.gpaDisplay)+'. '+UNCONFIRMED+'. <button type="button" class="f07-mini" data-do="rules">Change</button></p></details>'
}

// ---------- Rules and bands ----------

function bandsHtml(){
 const c=cuts(),bad=R.cutoffProblems(c),cal=R.calibrate(everyCourse().map(x=>x.course),c,marksState.rules)
 return'<div class="f07-bandwrap"><table class="f07-bands"><caption class="fx-note">LPU grades are relative, so these bands only drive estimates.</caption><thead><tr><th scope="col">Grade</th><th scope="col">Starts at</th><th scope="col">LPU</th><th scope="col">Your results suggest</th></tr></thead><tbody>'+['O','A+','A','B+','B','C'].map(g=>{
  const b=cal.brackets[g],err=errors['cut:'+g]
  return'<tr'+(bad.includes(g)?' class="bad"':'')+'><th scope="row">'+esc(g)+'</th><td><input class="fx-input" data-cut="'+esc(g)+'" inputmode="decimal" autocomplete="off" aria-label="'+esc(g)+' starts at" value="'+esc(err?.text??c[g]??'')+'"'+(err||bad.includes(g)?' aria-invalid="true"':'')+'>'+(err?'<small class="st-error" role="alert">'+esc(err.why)+'</small>':'')+'</td><td>'+(num(c[g])===R.BANDS[g]?'<span class="f07-fig">'+R.BANDS[g]+'</span>':doButton('Use '+R.BANDS[g],'lpu',g,{small:true}))+'</td><td>'+(b.estimate===null?'<span class="fx-note">—</span>':'<span class="f07-fig">'+(b.lo!==null&&b.lo<b.hi?fmt(b.lo)+' to '+fmt(b.hi):'at most '+fmt(b.hi))+'</span> '+(num(c[g])===b.estimate?'':doButton('Use '+fmt(b.estimate),'band:'+g,String(b.estimate),{small:true,kind:'quiet'})))+'</td></tr>'
 }).join('')+'<tr><th scope="row">D</th><td><span class="f07-fig">40</span></td><td><span class="f07-fig">40</span></td><td><span class="fx-note">Fixed by the pass rule</span></td></tr></tbody></table></div>'+
 '<div class="fx-actions">'+(R.TARGETS.some(g=>g!=='D'&&num(c[g])!==R.BANDS[g])?doButton('Use all LPU bands','lpuAll',null,{small:true}):'')+'</div>'
}
function rulesHtml(){
 const r=rules(),log=marksState.importLog||[]
 return'<details class="fx-panel f07-rules" data-rules'+(opened.has('rules')?' open':'')+'><summary><h3>Rules and grade bands</h3></summary><div class="f07-ruleslist">'+
  RULES.map(([k,label,options])=>'<label class="f07-rule"><span>'+esc(label)+'<small>'+UNCONFIRMED+'</small></span><select class="fx-input" data-rule="'+k+'">'+options.map(([v,l])=>'<option value="'+v+'"'+(same(v,r[k])?' selected':'')+'>'+l+'</option>').join('')+'</select></label>').join('')+
  '<label class="f07-rule"><span>Suggest retakes for grades below<small>Your choice</small></span><select class="fx-input" data-threshold>'+[4,5,6,7,8,9,10].map(n=>'<option value="'+n+'"'+(num(marksState.improveThreshold)===n?' selected':'')+'>'+n+' points</option>').join('')+'</select></label></div>'+
  '<h3 class="f07-sub">Grade bands</h3>'+bandsHtml()+
  '<h3 class="f07-sub">Attendance marks</h3><div class="f07-goalrow"><p class="fx-note">'+(marksState.attendanceTable?.length?'Your table has '+plural(marksState.attendanceTable.length,'row')+'.':'Type how attendance turns into marks, and the app will suggest them.')+'</p>'+doButton(marksState.attendanceTable?.length?'Edit table':'Set your marks table','table',null,{small:true})+'</div>'+
  (marksState.migration?.seen?'<div class="f07-goalrow"><p class="fx-note">The grade rules were updated on this copy of your marks.</p>'+doButton('See what changed','unsee',null,{small:true})+'</div>':'')+
  (log.length?'<h3 class="f07-sub">Portal imports</h3><ul class="fx-list">'+[...log].reverse().map(e=>'<li class="fx-row"><span class="grow">'+esc(ui.date(localDate(new Date(e.at)),{day:'numeric',month:'short',year:'numeric'}))+'</span><span class="fx-note">'+plural(e.courses,'course')+', '+plural(e.fields,'change')+'</span></li>').join('')+'</ul>':'')+'</details>'
}

function render(){
 const m=model(),any=marksState.semesters.length
 const head=K.head('Marks',{sub:'What each paper needs, by LPU rules',actionsHtml:(any?doButton('Paste portal marks','paste')+doButton('Term','newTerm',null,{iconName:'plus'}):'')+K.button('More',{attrs:{'data-do':'page','aria-label':'More for Marks'}})})
 return head+(any?standHtml(m)+migrationHtml(m)+tipsHtml(m)+planHtml(m)+ledgerHtml(m):startHtml())+rulesHtml()
}
// A redraw waits until focus has moved and a press has ended, so Tab and clicks still find their target.
let queued=0,typing=null
const FIELDS='[data-score],[data-weight],[data-cut],[data-goalvalue]'
const draw=()=>{queued||=setTimeout(paint)}
function paint(){
 clearTimeout(queued);queued=0
 if(pressed){stale=true;return}
 // Replacing a field in use would save its half-typed text, so the page redraws after the entry ends.
 if(typing&&document.activeElement===typing){host.dataset.stale='1';return}
 stale=false;typing=null
 if(!K.draw(host,render()))return
 refocus()
 const now=document.activeElement
 if(now instanceof HTMLInputElement&&host.contains(now)&&now.matches(FIELDS)&&now.value!==now.defaultValue)now.value=now.defaultValue
 for(const list of host.querySelectorAll('[data-list]'))ui.reorder(list,{onMove:(id,to)=>edit(id,'moved',(c,t)=>{const from=t.subjects.indexOf(c);t.subjects.splice(from,1);t.subjects.splice(to,0,c)})})
}
// Undoing a score from the toast removes the button that held focus, so focus goes back to the score field.
const returnTo=key=>{back={key,at:performance.now()}}
function refocus(){
 const b=back;back=null
 const now=document.activeElement
 if(!b||performance.now()-b.at>2000||now&&now!==document.body&&now.isConnected)return
 const field=host.querySelector('[data-score="'+CSS.escape(b.key)+'"]')
 if(field instanceof HTMLInputElement&&field.offsetParent)field.focus()
}
addEventListener('pointerdown',()=>{pressed=true},true)
for(const type of ['pointerup','pointercancel'])addEventListener(type,()=>setTimeout(()=>{pressed=false;if(stale)draw()}),true)
host.addEventListener('focusout',()=>setTimeout(()=>{if(host.dataset.stale)draw()}))
host.addEventListener('toggle',e=>{
 const d=/** @type {any} */(e.target)
 if(d.tagName!=='DETAILS'||!d.isConnected)return
 const set=(key,on)=>{if(on)opened.add(key);else opened.delete(key)}
 if('ledger'in d.dataset)set('ledger',d.open)
 else if('rules'in d.dataset)set('rules',d.open)
 else if(d.dataset.term){set('term-'+d.dataset.term,d.open);set('shut-'+d.dataset.term,!d.open)}
 else if(d.dataset.key)set(d.dataset.key,d.open)
},true)

// ---------- Scores ----------

const readScore=text=>{const m=/^(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?$/.exec(text.trim());return m?{scored:+m[1],total:m[2]===undefined?null:+m[2]}:null}
const reject=(key,text,why)=>{errors[key]={text,why};draw();return false}
// The line says what a new score did to the need of the same course.
function withNews(id,text,run){
 const look=()=>{const m=model(),x=m.all.find(y=>y.id===String(id));return{m,x,aim:m.plan.aims[id]}}
 const a=look(),target=a.aim||'D',before=a.x?needsOf(a.x,target):[]
 const out=run()
 if(!out?.ok)return out
 const b=look(),after=b.x?needsOf(b.x,target):[],n=after[0],was=before.find(p=>p.paper===n?.paper)
 moved=[]
 const say=n&&was?(n.status==='needed'&&was.status==='needed'?n.marks===was.marks?paperName(n.paper)+' need stays at '+needMarks(n):paperName(n.paper)+' need '+(n.marks<was.marks?'falls':'rises')+' from '+fmt(was.marks)+' to '+fmt(n.marks):paperName(n.paper)+' for '+targetName(target)+' is '+(n.status==='needed'?'now '+needMarks(n):needMarks(n))):b.x?.grade?(b.x.label==='Actual'?'Actual ':'Est. ')+b.x.grade:''
 news=text+(say?'. '+say:'')
 draw()
 return out
}
function saveScore(key,text){
 const[kind,id,role]=key.split(':'),hit=kind==='comp'?locatePart(id):locateAttempt(id)
 if(!hit)return false
 const paper=kind==='comp'?hit.part:hit.attempt.papers[role]||{scored:null,total:null},name=kind==='comp'?hit.part.label:paperName(role)
 const hidden=kind==='comp'&&hit.course.firstAttempt==='not-stored'&&ROLE_ORDER.includes(R.roleIn(paper))
 if(!text.trim()){
  delete errors[key]
  if(paper.scored==null||hidden){draw();return true}
  withNews(hit.course.id,short(hit.course)+' '+name+' cleared',()=>edit(hit.course.id,name+' cleared',()=>{paper.scored=null;delete paper.source},{also:()=>returnTo(key)}))
  return true
 }
 const v=readScore(text)
 if(!v)return reject(key,text,'Type a mark such as 22 or 22/25')
 const weight=kind==='comp'?num(paper.weight):num(R.sitting(hit.course,hit.attempt,marksState.rules).find(p=>p.retake&&p.role===role)?.weight)
 const known=hidden?null:num(paper.total),total=v.total??(known||weight)
 if(!total)return reject(key,text,'Type the maximum too, such as 22/25')
 if(v.scored>total)return reject(key,text,v.total===null?'Above '+fmt(total)+'. Type the maximum too, such as '+fmt(v.scored)+'/'+fmt(Math.ceil(v.scored/10)*10):'The mark is above its maximum')
 delete errors[key]
 const assumed=v.total===null&&(known?!!paper.totalAssumed:true)
 if(!hidden&&num(paper.scored)===v.scored&&known===total&&!!paper.totalAssumed===assumed){draw();return true}
 withNews(hit.course.id,short(hit.course)+' '+name+' '+fmt(v.scored)+'/'+fmt(total),()=>edit(hit.course.id,name+' '+fmt(v.scored)+'/'+fmt(total),c=>{
  if(hidden){
   // Typing a first-sitting mark stores that sitting again beside the retake.
   for(const p of c.components)if(ROLE_ORDER.includes(R.roleIn(p)))Object.assign(p,{scored:null,total:null})
   delete c.firstAttempt;c.reappearMode=false
  }
  const at=kind==='comp'?paper:c.attempts.find(a=>same(a.id,id)).papers[role]??={}
  Object.assign(at,{scored:v.scored,total});delete at.source
  if(assumed)at.totalAssumed=true;else delete at.totalAssumed
 },{also:()=>returnTo(key)}))
 return true
}
function saveWeight(id,text){
 const hit=locatePart(id),v=text.trim()===''?null:Number(text)
 if(!hit)return false
 if(v!==null&&!(v>=0&&v<=100)){showToast('Use a weight from 0 to 100','warning');return false}
 if(num(hit.part.weight)!==v)edit(hit.course.id,hit.part.label+' weight '+(v??'blank'),()=>{hit.part.weight=v},{toast:false})
 return true
}
function saveBand(g,value){
 const key='cut:'+g,v=String(value).trim()===''?NaN:Number(value),next={...cuts(),[g]:v}
 const wasBad=R.cutoffProblems(cuts()).length,bad=R.cutoffProblems(next).length
 if(num(cuts()[g])===v){delete errors[key];return true}
 if(!(v>=40&&v<=100))return reject(key,String(value),'Use 40 to 100')
 if(bad&&bad>=wasBad){
  const i=R.LADDER.indexOf(g),below=i>2?cuts()[R.LADDER[i-1]]:40,above=cuts()[R.LADDER[i+1]]
  return reject(key,String(value),'Keep it '+(above==null?'above '+fmt(below):'between '+fmt(below)+' and '+fmt(above)))
 }
 delete errors[key]
 change(g+' starts at '+fmt(v),s=>{s.cutoffs=next;s.cutoffsSource='custom'})
 return true
}
const useBands=(label,cutoffs,source)=>{for(const k of Object.keys(errors))if(k.startsWith('cut:'))delete errors[k];change(label,s=>{s.cutoffs={...cutoffs};s.cutoffsSource=source;delete s.cutoffsReview})}

const moveNext=(input,selector)=>{const list=[...host.querySelectorAll(selector)],next=list[list.indexOf(input)+1];if(next instanceof HTMLInputElement&&next.offsetParent){next.focus();next.select()}else input.blur()}
// The first click into a filled field selects it, so typing replaces the old value.
let entering=null
K.on(host,'input',FIELDS,el=>{typing=el})
host.addEventListener('change',()=>{typing=null},true)
host.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key==='Escape')typing=null},true)
K.on(host,'focusin',FIELDS,el=>{entering=el})
K.on(host,'click',FIELDS,el=>{if(entering===el)el.select();entering=null})
K.on(host,'change','[data-score]',el=>saveScore(el.dataset.score,el.value))
K.on(host,'change','[data-weight]',el=>saveWeight(el.dataset.weight,el.value))
K.on(host,'change','[data-cut]',el=>saveBand(el.dataset.cut,el.value))
K.on(host,'keydown',FIELDS,(el,e)=>{
 const d=el.dataset
 if(e.key==='Escape'){
  if(d.score)delete errors[d.score]
  if(d.cut)delete errors['cut:'+d.cut]
  el.value=el.defaultValue;el.blur();draw();return
 }
 if(e.key!=='Enter')return
 e.preventDefault()
 if(d.score!==undefined){if(saveScore(d.score,el.value))moveNext(el,'[data-score]')}
 else if(d.weight!==undefined){if(saveWeight(d.weight,el.value))moveNext(el,'[data-weight]')}
 else el.blur()
})
K.on(host,'change','[data-goalvalue]',el=>{
 const kind=goalKind(),v=el.value.trim()===''?null:Number(el.value)
 if(v!==null&&!(v>0&&v<=10)){showToast('Use a goal from 0 to 10','warning');el.setAttribute('aria-invalid','true');return}
 setGoal(kind,v)
})
function setGoal(kind,v){
 const m=model()
 if(!m.term)return
 moved=[];news=''
 change((kind==='cgpa'?'CGPA':'TGPA')+' goal '+(v===null?'cleared':fmt(v)),s=>{s.goalKind=kind;if(kind==='cgpa')s.targetCGPA=v;else m.term.targetSGPA=v})
}
K.on(host,'click','[data-goal]',el=>{if(el.dataset.goal!==goalKind())change('Goal is now '+el.dataset.goal.toUpperCase(),s=>{s.goalKind=el.dataset.goal},{toast:false})})
K.on(host,'change','[data-grade]',el=>setGrade(el.dataset.grade,el.value))
function setGrade(id,grade){
 const hit=locate(id)
 if(!hit||(hit.course.grade||'')===(grade||''))return
 moved=[];news=''
 edit(id,grade?'actual grade '+grade:'actual grade cleared',c=>{
  if(c.grade)c.gradeHistory=[...(c.gradeHistory||[]),{id:S.uid('gh-'),grade:c.grade,at:Date.now()}]
  c.grade=grade||''
 })
}
K.on(host,'change','[data-rule]',el=>{const k=el.dataset.rule,v=k==='attemptsAllowed'?+el.value:el.value;change('Marks rule changed',s=>{s.rules={...rules(),[k]:v}})})
K.on(host,'change','[data-threshold]',el=>change('Retake suggestions changed',s=>{s.improveThreshold=+el.value}))
K.on(host,'change','[data-retake]',el=>edit(el.dataset.retake,el.value?'retake planned for '+el.value:'retake plan cleared',c=>{c.plannedRetake=el.value||null}))
K.on(host,'change','[data-retakesOn]',el=>change(el.checked?'Planned retakes count':'Planned retakes do not count',s=>{s.planWithRetakes=el.checked}))

// ---------- Terms and courses ----------

host.addEventListener('submit',e=>{
 e.preventDefault()
 const form=/** @type {HTMLFormElement} */(e.target),get=name=>/** @type {HTMLInputElement} */(form.elements.namedItem(name)).value.trim()
 if('start'in form.dataset){
  const rows=/** @type {any[]} */([...form.querySelectorAll('.f07-tick')]).filter(r=>r.querySelector('[name=on]').checked)
  const picked=rows.map(r=>({s:S.subjects.get(r.dataset.id),credits:r.querySelector('[name=credits]').value.trim(),type:r.querySelector('[name=type]').value}))
  const bad=rows[picked.findIndex(p=>creditProblem(p.credits))]
  if(bad){const i=bad.querySelector('[name=credits]');i.setAttribute('aria-invalid','true');i.focus();showToast('Use credits from 0 to 40, or leave them blank','warning');return}
  const term=newTerm(get('term')||'Term 1')
  term.subjects=picked.map(p=>newCourse({name:p.s.code+(p.s.name?': '+p.s.name:''),credits:p.credits,type:p.type,subjectId:p.s.id}))
  opened.add('ledger')
  change(term.name+' started',s=>{s.semesters.push(term)})
  if(term.subjects.some(c=>c.components.some(p=>p.weight===null)))focusSoon('[data-weight]')
  return
 }
 if(form.dataset.add!==undefined){
  const id=form.dataset.add,t=termOf(id),name=get('name'),credits=get('credits'),type=get('type')
  const error=!name?'Type a course name':creditProblem(credits)||(t.subjects.some(c=>code(c.name).toLowerCase()===code(name).toLowerCase())?code(name)+' is already in '+t.name:'')
  if(error){drafts[id]={name,credits,type,error};draw();focusSoon('[data-add="'+CSS.escape(id)+'"] [name='+(creditProblem(credits)&&name?'credits':'name')+']');return}
  const known=S.subjects.resolve(code(name)),own=known.subject&&!known.subject.reserved&&known.match!=='near'?known.subject:null
  delete drafts[id]
  const course=newCourse({name:own&&!name.includes(':')&&own.name?own.code+': '+own.name:name,credits:credits===''?own?.credits:credits,type,subjectId:own?.id})
  change(short(course)+' added',()=>{t.subjects.push(course)})
  const twin=everyCourse().find(x=>x.term!==t&&short(x.course).toLowerCase()===short(course).toLowerCase())
  if(twin)showToast(short(course)+' is also in '+twin.term.name+'. A retake belongs there, under Add attempt.','info')
  // The next row starts empty, whatever the last draw kept.
  form.reset()
  setTimeout(()=>{const f=host.querySelector('[data-add="'+CSS.escape(id)+'"]');if(!f)return;for(const i of f.querySelectorAll('input'))i.value='';f.querySelector('[name=name]').focus()})
 }
})
const creditProblem=v=>v===''||Number(v)>=0&&Number(v)<=40?'':'Use credits from 0 to 40'
host.addEventListener('input',e=>{const f=e.target instanceof Element&&e.target.closest('[data-add]');if(f)drafts[f.dataset.add]={name:f.elements.name.value,credits:f.elements.credits.value,type:f.elements.type.value}})
async function addTerm(){
 const v=await ui.form({title:'Add a term',action:'Add term',fields:[{name:'name',label:'Term name',value:nextTermName(),required:true,maxlength:60}]})
 if(!v)return
 const t=newTerm(v.name);change(t.name+' added',s=>{s.semesters.push(t)});openTerm(t);focusSoon('[data-add="'+CSS.escape(t.id)+'"] [name=name]')
}
const plannerFields={name:{label:'Course name',required:true,maxlength:120,get:id=>locate(id)?.course.name,set:(id,v)=>{const x=locate(id);x.course.name=v;const s=S.subjects.resolve(code(v));if(s.subject&&!s.subject.reserved&&s.match!=='near')x.course.subjectId=s.id;else delete x.course.subjectId;saveMarksState()}},
 credits:{label:'Credits',type:'number',min:0,max:40,step:.5,get:id=>locate(id)?.course.credits,set:(id,v)=>{locate(id).course.credits=v;saveMarksState()}}}
ui.editable('mark',plannerFields)
ui.editable('term',{name:{label:'Term name',required:true,maxlength:60,get:id=>termOf(id)?.name,set:(id,v)=>{termOf(id).name=v;saveMarksState()}}})
ui.editable('markplan',{name:{label:'Plan name',required:true,maxlength:60,get:id=>marksState.scenarios.find(p=>same(p.id,id))?.name,set:(id,v)=>{marksState.scenarios.find(p=>same(p.id,id)).name=v;saveMarksState()}}})
const setCourseField=(id,field,v)=>S.undo.run(plannerFields[field].label+' changed',()=>plannerFields[field].set(id,v))

function addAttempt(id){
 const x=model().all.find(y=>y.id===String(id))
 if(!x)return
 const kind=ZERO.includes(x.grade)||!x.grade?'reappear':'improvement'
 const papers=Object.fromEntries(ROLE_ORDER.filter(r=>x.course.components.some(c=>R.roleIn(c)===r)).map(r=>[r,{scored:null,total:null}]))
 const attempt={id:S.uid('at-'),kind,papers,source:'entered',createdAt:Date.now()}
 edit(id,kind+' added',c=>{c.attempts=[...(c.attempts||[]),attempt]})
 focusSoon('[data-score^="att:'+CSS.escape(attempt.id)+':"]')
 return attempt
}
function copyWeights(id,fromId){
 const from=locate(fromId).course
 edit(id,'weights copied from '+short(from),c=>{
  const left=[...c.components]
  const next=from.components.map(p=>{
   const role=R.roleIn(p),i=left.findIndex(y=>R.roleIn(y)===role)
   return i<0?newPart(p.label,role,p.weight):{...left.splice(i,1)[0],weight:p.weight}
  })
  c.components=[...next,...left.map(p=>R.entered(p)?p:{...p,weight:0}).filter(R.entered)]
  if(from.type)c.type=from.type
 })
}
async function detailsForm(id){
 const c=locate(id)?.course;if(!c)return
 const v=await ui.form({title:short(c)+' planning details',fields:[
  {name:'difficulty',label:'Difficulty',type:'select',options:DIFFICULTY,value:c.difficulty,hint:'The plan raises easier, heavier courses first'},
  {name:'before',label:'Reappear attempts before this app',type:'number',min:0,max:20,value:c.attemptsBefore||0},
  {name:'limit',label:'Reappear attempts allowed',type:'number',min:1,max:10,value:R.limitOf(c,marksState.rules),hint:UNCONFIRMED},
  {name:'locked',label:'Keep this grade and never suggest a retake',type:'checkbox',value:c.locked}]})
 if(!v)return
 edit(id,'details saved',x=>{
  x.difficulty=+v.difficulty;x.locked=v.locked;x.attemptsBefore=+v.before||0;delete x.attemptsReview
  const limit=+v.limit
  if(limit&&limit!==R.limitOf(x,marksState.rules)){x.chancesTotal=limit;x.limitSet=true}
 })
}
function partsSheet(id){
 const name=short(locate(id).course)
 ui.sheet({title:name+' components',kind:'wide',actions:[{label:'Done',primary:true}],onClose:()=>draw(),content(body){
  const paint=()=>{
   const c=locate(id)?.course;if(!c)return
   const total=c.components.reduce((n,p)=>n+(num(p.weight)||0),0)
   K.draw(body,'<div data-feature="F07x" class="f07-sheet"><div class="f07-goalrow"><label class="f07-inline"><span>Course type</span><select class="fx-input" data-type><option value="">Not set</option>'+Object.entries(TYPE_NAMES).map(([v,l])=>'<option value="'+v+'"'+(R.courseType(c)===v?' selected':'')+'>'+l+'</option>').join('')+'</select></label><p class="fx-note'+(Math.abs(total-100)>.01?' fx-warn':'')+'">Weights add to '+fmt(total)+' of 100</p></div>'+
    '<div class="f07-edits">'+c.components.map(p=>'<div class="f07-edit" data-id="'+esc(p.id)+'"><button type="button" class="f07-grip" data-handle aria-label="Move '+esc(p.label)+'. Alt and arrow keys also move it">⠿</button><input class="fx-input" data-f="label" maxlength="60" aria-label="Component name" value="'+esc(p.label)+'"><select class="fx-input" data-f="role" aria-label="Kind of '+esc(p.label)+'">'+(R.roleIn(p)?'':'<option value="" selected>Choose</option>')+ROLES.map(([v,l])=>'<option value="'+v+'"'+(R.roleIn(p)===v?' selected':'')+'>'+l+(R.roleIn(p)===v&&!p.role?', assumed':'')+'</option>').join('')+'</select><label class="f07-weight"><input class="fx-input" data-f="weight" inputmode="decimal" aria-label="'+esc(p.label)+' weight" value="'+esc(p.weight??'')+'"><span>%</span></label><label class="f07-weight"><span>out of</span><input class="fx-input" data-f="total" inputmode="decimal" aria-label="'+esc(p.label)+' maximum" value="'+esc(p.total??'')+'"></label>'+K.button('Delete',{small:true,kind:'quiet',attrs:{'data-f':'delete','aria-label':'Delete '+p.label}})+'</div>').join('')+'</div>'+
    '<div class="fx-actions">'+K.button('Add component',{small:true,iconName:'plus',attrs:{'data-f':'add'}})+(c.components.some(R.entered)?'':TYPES.map(([v,l])=>K.button(l+' set',{small:true,kind:'quiet',attrs:{'data-preset':v}})).join(''))+'</div></div>')
   ui.reorder(body.querySelector('.f07-edits'),{onMove:(pid,to)=>{edit(id,'components reordered',x=>{const i=x.components.findIndex(p=>same(p.id,pid)),[p]=x.components.splice(i,1);x.components.splice(to,0,p)});paint()}})
  }
  paint()
  K.on(body,'change','[data-type]',el=>{edit(id,'type changed',c=>{if(el.value)c.type=el.value;else delete c.type});paint()})
  K.on(body,'change','[data-f]',el=>{
   const pid=el.closest('[data-id]').dataset.id,f=el.dataset.f,raw=el.value.trim(),p=locatePart(pid)?.part;if(!p)return
   if(f==='label'?!raw:f!=='role'&&raw!==''&&(!(Number(raw)>=0)||f==='weight'&&+raw>100||f==='total'&&(+raw<=0||num(p.scored)!==null&&+raw<num(p.scored)))){showToast(f==='label'?'Type a component name':f==='weight'?'Use a weight from 0 to 100':'The maximum has to be at least the mark','warning');el.value=p[f]??'';return}
   edit(id,'component changed',()=>{if(f==='label'||f==='role'){if(raw)p[f]=raw}else p[f]=raw===''?null:+raw;if(f==='total')delete p.totalAssumed},{toast:false});paint()
  })
  K.on(body,'click','button[data-f=delete]',el=>{const pid=el.closest('[data-id]').dataset.id;edit(id,'component deleted',c=>{c.components=c.components.filter(p=>!same(p.id,pid))});paint()})
  K.on(body,'click','button[data-f=add]',()=>{const p=newPart('New component','ca',null);edit(id,'component added',c=>{c.components.push(p)});paint();const i=body.querySelector('[data-id="'+p.id+'"] input');i?.focus();i?.select()})
  K.on(body,'click','[data-preset]',el=>{setType(id,el.dataset.preset);paint()})
 }})
}
const setType=(id,type)=>edit(id,'components set',c=>{c.type=type==='theoryNoMte'?'theory':type;c.components=presetParts(type)})

S.actions.register('mark',(record,id)=>{
 const hit=locate(id);if(!hit)return[]
 const{course:c,term}=hit,others=marksState.semesters.filter(t=>t!==term)
 return[{label:'Edit components',run:()=>partsSheet(id)},{label:'Planning details',detail:'Difficulty, attempts and lock',run:()=>detailsForm(id)},
  copyFrom(c).length&&{label:'Copy weights from',run:()=>chooseCopy(id)},
  ...others.slice(-6).map(t=>({label:'Move to '+t.name,run:()=>edit(id,'moved to '+t.name,(x,from)=>{from.subjects=from.subjects.filter(y=>y!==x);t.subjects.push(x)})})),
  {label:'Delete course',danger:true,run:()=>removeCourse(id)}]
})
const rowMenu=id=>host.querySelector('[data-more="mark:'+CSS.escape(id)+'"]')||host
const chooseCopy=id=>ui.menu(rowMenu(id),copyFrom(locate(id).course).map(x=>({label:short(x.course),detail:x.course.components.map(p=>p.label+' '+fmt(num(p.weight)||0)).join(', '),run:()=>copyWeights(id,x.course.id)})),'Copy weights from')
const removeCourse=id=>edit(id,'deleted',(c,t)=>{t.subjects=t.subjects.filter(x=>x!==c)})
const removeTerm=id=>{const t=termOf(id);return t&&change(t.name+' deleted',s=>{s.semesters=s.semesters.filter(x=>x!==t)})}
const shiftTerm=(id,by)=>{const list=marksState.semesters,i=list.findIndex(t=>same(t.id,id));change('Term moved',s=>{const[t]=s.semesters.splice(i,1);s.semesters.splice(i+by,0,t)})}
S.actions.register('term',(record,id)=>{
 const i=marksState.semesters.findIndex(t=>same(t.id,id)),t=marksState.semesters[i]
 return t?[{label:'Move earlier',disabled:!i,run:()=>shiftTerm(id,-1)},{label:'Move later',disabled:i===marksState.semesters.length-1,run:()=>shiftTerm(id,1)},
  {label:'Delete term',detail:t.subjects.length?plural(t.subjects.length,'course')+' go with it':'',danger:true,run:()=>removeTerm(id)}]:[]
})

// ---------- Aims ----------

function shiftAims(label,fn){
 const before=model().plan.aims
 news=''
 const out=change(label,fn)
 const after=model()
 moved=after.plan.lines.filter(x=>before[x.id]&&after.plan.aims[x.id]&&before[x.id]!==after.plan.aims[x.id]).map(x=>({id:x.id,code:short(x.course),from:before[x.id],to:after.plan.aims[x.id]}))
 return out
}
function setAim(id,grade){
 const x=locate(id);if(!x)return
 shiftAims(short(x.course)+(grade?' aim '+grade:' aim follows the plan'),()=>{if(grade)Object.assign(x.course,{goal:grade,pinnedGoal:true});else{delete x.course.goal;delete x.course.pinnedGoal}})
 moved=moved.filter(y=>y.id!==String(id));draw()
}
const clearAims=()=>{shiftAims('Aims reset',()=>{for(const{course}of everyCourse()){delete course.goal;delete course.pinnedGoal}});moved=[];draw()}
const fillAims=grade=>{shiftAims('Every aim set to '+grade,()=>{for(const x of model().plan.lines)Object.assign(x.course,{goal:grade,pinnedGoal:true})});moved=[];draw()}

function sumHtml(x,n){
 if(n.status==='blocked')return'<p class="fx-warn">'+esc(R.checkText(n.blockedBy))+'. The course cannot pass in this sitting.</p>'
 const scale='× '+fmt(n.max)+' ÷ '+fmt(n.weight),larger=n.exact
 return'<dl class="f07-sum"><dt>Marks from the rest</dt><dd>'+fmt(n.fixed)+' of 100</dd><dt>'+(n.floor>40?esc(n.target)+' starts at '+fmt(n.floor):'Total of 40')+'</dt><dd>('+fmt(n.floor)+' − '+fmt(n.fixed)+') '+scale+' = '+fmt(Math.max(0,n.byTotal))+'</dd>'+
  (n.route?'<dt>30% rule, '+(n.route==='combined'?'ETE + MTE '+METHOD[n.method]:n.paper==='ete'?'ETE alone':'practical')+'</dt><dd>'+fmt(Math.max(0,n.by30))+'</dd>':'')+'<dt>You need the larger</dt><dd><b>'+(n.status==='needed'?needMarks(n)+(n.marks!==larger?', from '+fmt(larger):''):esc(needMarks(n)))+'</b></dd></dl>'+
  (n.assumes.length?'<p class="fx-note">Assumes '+esc(n.assumes.join(', '))+'.</p>':'')
}
function openRules(x,n){
 const r=rules(),out=[]
 if(n.method&&n.paper==='ete')out.push('ETE + MTE combined '+METHOD[r.combinedMethod])
 if(n.target!=='D')out.push(r.boundary==='exact'?'Exact totals against each band':'Totals rounded before each band')
 if(x.attempt)out.push('30% rule '+(r.retake30==='apply'?'applies':'does not apply')+' to a retake')
 if(x.attempt&&R.courseType(x.course)==='theory_practical')out.push('MTE weight '+(r.practicalRetakeMte==='spread'?'shared by both papers':'moves to the ETE'))
 return out
}
/** @param {{paper?:string,target?:string,plan?:boolean}} [options] */
function whyPopover(anchor,id,options={}){
 const{paper,target,plan=false}=options
 const m=model(),x=m.all.find(y=>y.id===String(id));if(!x)return
 const aim=target||m.plan.aims[x.id]||'D',row=m.plan.rows.find(r=>r.id===x.id)
 ui.popover(anchor,(el,close)=>{
  el.classList.add('f07-why')
  const needs=(target?needsOf:aimNeeds)(x,aim).filter(n=>!paper||n.paper===paper)
  const open=[...new Set(needs.flatMap(n=>openRules(x,n)))]
  el.innerHTML='<h3>'+esc(short(x.course))+' '+(aim==='D'?'pass':'aim '+esc(aim))+'</h3>'+
   (plan?'<p class="fx-note">'+(num(x.credits)===null?'Credits missing':plural(num(x.credits),'credit'))+', '+String(DIFFICULTY.find(d=>d[0]===(num(x.course.difficulty)||3))[1]).toLowerCase()+' difficulty. '+(x.course.pinnedGoal?'You hold this aim.':m.plan.goal===null?'Without a goal, the plan shows the pass.':aim==='D'?'Every course passes before any grade is raised.':row&&aim===row.floor?'Your marks already secure this.':'Raised by credits ÷ difficulty to reach your goal.')+'</p>':'')+
   (needs.length?needs.map(n=>(needs.length>1?'<h4>'+paperName(n.paper)+'</h4>':'')+sumHtml(x,n)).join(''):'<p class="fx-note">'+esc(x.res.issues.map(R.issueText).join('. ')||'Waiting for '+waitingFor(x).join(', '))+'</p>')+
   (plan&&needs.length?'<table class="f07-all"><caption class="fx-note">All grades</caption>'+R.TARGETS.map(g=>'<tr><th scope="row">'+targetName(g)+'</th>'+needsOf(x,g).map(n=>'<td class="fx-num">'+esc(needMarks(n))+'</td>').join('')+'</tr>').join('')+'</table>':'')+
   (open.length?'<p class="fx-note f07-open"><b>'+UNCONFIRMED+'</b><br>'+open.map(esc).join('<br>')+'</p>':'')+
   '<div class="fx-actions">'+(target&&!(x.course.pinnedGoal&&x.course.goal===target)?K.button('Set as aim',{small:true,kind:'primary',attrs:{'data-p':'aim'}}):'')+(open.length?K.button('Change rules',{small:true,kind:'quiet',attrs:{'data-p':'rules'}}):'')+K.button('Close',{small:true,kind:'quiet',attrs:{'data-p':'close'}})+'</div>'
  K.on(el,'click','[data-p]',b=>{close();if(b.dataset.p==='aim')setAim(id,target);if(b.dataset.p==='rules')showRules()})
 },{label:'How this need is worked out'})
}
const showRules=()=>{opened.add('rules');draw();focusSoon('[data-rules] select')}

async function savePlan(){
 const m=model(),grades={...Object.fromEntries(m.plan.lines.map(x=>[x.id,m.plan.aims[x.id]||'D'])),...Object.fromEntries(m.all.filter(planned).map(x=>[x.id,planned(x)]))}
 if(!Object.keys(grades).length){showToast('No open course to save a plan for','info');return}
 const v=await ui.form({title:'Save this plan',action:'Save plan',fields:[{name:'name',label:'Plan name',value:'Plan '+((marksState.scenarios||[]).length+1),required:true,maxlength:60}]})
 if(!v)return
 change('Plan saved',s=>{
  const row={id:S.uid('sp-'),name:v.name,grades,names:Object.fromEntries(Object.keys(grades).map(id=>[id,short(locate(id).course)])),changed:Object.keys(grades).length}
  s.scenarios=[...(s.scenarios||[]),{...row,cgpa:savedValue(m,row).value}]
 })
 opened.add('saved');draw()
}
function usePlan(id){
 const p=(marksState.scenarios||[]).find(x=>same(x.id,id));if(!p)return
 shiftAims(p.name+' set as aims',()=>{for(const x of model().all){
  const g=p.grades[x.id];if(R.step(g)<1)continue
  if(x.open)Object.assign(x.course,{goal:g,pinnedGoal:true})
  else if(R.step(g)>R.step(x.grade))x.course.plannedRetake=g
 }});draw()
}

// ---------- Portal import ----------

const tight=t=>String(t).toLowerCase().replace(/[^a-z0-9]/g,'')
// Compares pasted courses with one term, field by field. Nothing is saved here.
function comparePaste(text,termId){
 const term=termOf(termId)
 return parseUMSMarks(text).map(p=>{
  const inTerm=term?.subjects.find(c=>[short(c),code(c.name)].some(n=>tight(n)===tight(p.code))),away=!inTerm&&everyCourse().find(x=>tight(short(x.course))===tight(p.code))
  const course=inTerm||away?.course||null,subject=S.subjects.byCode(p.code),roles=p.components.map(c=>R.roleOf(c.label))
  const credits=course?course.credits:subject?.credits??null
  const base={code:p.code,name:p.name,course,where:away?away.term.name:'',subject,credits:num(credits)}
  const ends=p.components.filter(c=>R.roleOf(c.label)==='ete'||R.roleOf(c.label)==='practical'),own=role=>course?.components.filter(c=>R.roleIn(c)===role).reduce((n,c)=>n+(num(c.weight)||0),0)||0
  const merged=course&&!roles.includes('mte')&&own('mte')>0&&ends.length&&Math.abs(ends.reduce((n,c)=>n+c.weight,0)-own('mte')-own('ete')-own('practical'))<.01
  const left=[...(course?.components||[])]
  const fields=p.components.filter(c=>!merged||!ends.includes(c)).map(c=>{
   const role=R.roleOf(c.label),i=left.findIndex(o=>tight(o.label)===tight(c.label)),j=i>=0?i:left.filter(o=>R.roleIn(o)===role).length===1&&p.components.filter(o=>R.roleOf(o.label)===role).length===1?left.findIndex(o=>R.roleIn(o)===role):-1
   const old=j>=0?left.splice(j,1)[0]:null,total=c.total??(c.scored!==null?c.weight:null),had=old&&R.entered(old),has=c.scored!==null
   const scoreDiff=has&&(!had||num(old.scored)!==c.scored||num(old.total)!==total),weightDiff=!old||num(old.weight)!==c.weight
   return{label:c.label,role,old,scored:c.scored,total,assumed:c.total===null&&has,weight:c.weight,scoreDiff,weightDiff,diff:!old||scoreDiff||weightDiff,tick:!(had&&scoreDiff)}
  })
  const attempt=merged&&ends.some(c=>c.scored!==null)?{tick:true,papers:Object.fromEntries(ends.map(c=>[R.roleOf(c.label),{scored:c.scored,total:c.total??c.weight}]))}:null
  const twin=attempt&&(course.attempts||[]).some(a=>Object.entries(attempt.papers).every(([r,v])=>num(a.papers[r]?.scored)===v.scored&&num(a.papers[r]?.total)===v.total))
  return{...base,fields,attempt:twin?null:attempt,merged}
 })
}
function openPaste(text=''){
 const last=marksState.semesters.at(-1),current=model().term
 const st={text,term:String((current||last)?.id??'new'),rows:[],credits:{},off:new Set(),on:new Set()}
 ui.sheet({title:'Paste portal marks',kind:'wide',actions:[{label:'Cancel'},{label:'Apply',primary:true,run:s=>{if(apply())s.close()}}],content(body){
  body.innerHTML='<div data-feature="F07x" class="f07-sheet"><div class="f07-goalrow"><label class="f07-inline"><span>Add to</span><select class="fx-input" data-i="term">'+[...marksState.semesters].reverse().map(t=>'<option value="'+esc(t.id)+'"'+(same(t.id,st.term)?' selected':'')+'>'+esc(t.name)+'</option>').join('')+'<option value="new"'+(st.term==='new'?' selected':'')+'>New term, '+esc(nextTermName())+'</option></select></label></div><textarea class="fx-input" data-i="text" rows="5" autofocus aria-label="Portal marks" placeholder="On the portal open Marks, then Marks Distribution. Copy the whole block and paste it here.">'+esc(text)+'</textarea><div class="f07-preview" aria-live="polite"></div></div>'
  const view=body.querySelector('.f07-preview')
  const paint=()=>{
   st.rows=comparePaste(st.text,st.term)
   K.draw(view,!st.text.trim()?'<p class="fx-note">Awaited marks stay blank. You check every change before it is saved.</p>':!st.rows.length?'<p class="fx-warn" role="alert">No course found in this text</p>':st.rows.map((r,i)=>{
    const changes=r.fields.map((f,j)=>({f,key:i+':'+j})).filter(x=>x.f.diff)
    const line=(key,on,html)=>'<label class="f07-diff"><input type="checkbox" data-t="'+key+'"'+(on?' checked':'')+'><span>'+html+'</span></label>'
    const show=(s,t)=>s==null?'blank':fmt(num(s))+'/'+fmt(num(t)??0)
    return'<section class="f07-found"><header><b>'+esc(r.name)+'</b><span class="fx-note">'+(r.course?r.where?'Already in '+esc(r.where):'Updates this course':'New course')+'</span>'+(r.credits===null?'<label class="f07-weight"><input class="fx-input" data-c="'+esc(r.code)+'" inputmode="decimal" aria-label="Credits for '+esc(r.code)+'" value="'+esc(st.credits[r.code]??'')+'"><span>credits</span></label>':'')+'</header>'+
     changes.map(({f,key})=>line(key,ticked(st,key,f.tick),esc(f.label)+' '+(f.scoreDiff?(f.old&&R.entered(f.old)?'<del>'+show(f.old.scored,f.old.total)+'</del> → ':'')+'<b>'+show(f.scored,f.total)+'</b>':f.old?'':'awaited')+(f.weightDiff?' <small>weight '+(f.old&&num(f.old.weight)!==null?fmt(num(f.old.weight))+' → ':'')+fmt(f.weight)+'%</small>':'')+(f.tick?'':' <small class="fx-warn">replaces a mark you typed</small>'))).join('')+
     (r.attempt?line(i+':a',ticked(st,i+':a',true),'New attempt, '+Object.entries(r.attempt.papers).map(([k,v])=>paperName(k)+' <b>'+show(v.scored,v.total)+'</b>').join(', ')+' <small>The portal merged MTE into the end term. Your first sitting stays.</small>'):'')+
     (!changes.length&&!r.attempt?'<p class="fx-note">Nothing new here</p>':'')+'</section>'
   }).join(''))
  }
  paint()
  K.on(body,'input','[data-i]',el=>{st[el.dataset.i]=el.value;st.off.clear();st.on.clear();paint()})
  K.on(body,'change','[data-t]',el=>{const k=el.dataset.t;(el.checked?st.on:st.off).add(k);(el.checked?st.off:st.on).delete(k)})
  K.on(body,'input','[data-c]',el=>{st.credits[el.dataset.c]=el.value})
 }})
 function apply(){
  if(!st.rows.length){showToast('No course found in this text','warning');return false}
  if(Object.values(st.credits).some(v=>creditProblem(v.trim()))){showToast('Use credits from 0 to 40, or leave them blank','warning');return false}
  const touched=new Set();let fields=0
  const previous=[]
  moved=[];news=''
  const done=change('Portal marks added',s=>{
   let term=termOf(st.term)
   if(!term&&st.rows.some(r=>!r.course)){term=newTerm(nextTermName());s.semesters.push(term)}
   st.rows.forEach((r,i)=>{
    const picks=r.fields.filter((f,j)=>f.diff&&ticked(st,i+':'+j,f.tick)),attempt=r.attempt&&ticked(st,i+':a',true)?r.attempt:null
    let c=r.course
    if(!c){if(!picks.length)return;c=newCourse({name:r.name,credits:r.credits,subjectId:r.subject?.id});term.subjects.push(c)}
    else if(picks.length||attempt)previous.push({id:S.uid('ip-'),courseId:c.id,components:structuredClone(c.components)})
    const typed=(st.credits[r.code]||'').trim()
    if(num(c.credits)===null&&typed!==''){c.credits=+typed;touched.add(c)}
    for(const f of picks){
     fields++;touched.add(c)
     let p=f.old
     if(!p){p=newPart(f.label,f.role,f.weight);if(!f.role)delete p.role;c.components.push(p)}
     p.weight=f.weight
     if(f.scoreDiff){
      Object.assign(p,{scored:f.scored,total:f.total});delete p.source
      if(f.assumed)p.totalAssumed=true;else delete p.totalAssumed
     }else if(num(p.total)===null&&f.total!==null)p.total=f.total
    }
    if(!r.course){const type=R.typeFromRoles(c);if(type)c.type=type}
    if(attempt){
     fields++;touched.add(c)
     const bad=ZERO.includes(R.courseResult(c,cuts(),marksState.rules).counted||'')
     c.attempts=[...(c.attempts||[]),{id:S.uid('at-'),kind:bad?'reappear':'improvement',papers:structuredClone(attempt.papers),source:'import',createdAt:Date.now()}]
    }
   })
   if(!touched.size)return false
   s.importLog=[...(s.importLog||[]),{id:S.uid('im-'),at:Date.now(),courses:touched.size,fields,previous}]
  },{message:'Portal marks added'})
  if(!done.ok)showToast('Nothing was ticked, so nothing changed','info')
  else opened.add('ledger')
  draw()
  return true
 }
}
const ticked=(st,key,base)=>st.on.has(key)||base&&!st.off.has(key)
// A sheet that is still fading out after Escape or Close no longer counts as open, so a paste right after it still opens the preview.
const leaving=new WeakMap()
const leave=d=>{if(d instanceof window.HTMLDialogElement)leaving.set(d,performance.now())}
document.addEventListener('cancel',e=>leave(e.target),true)
document.addEventListener('click',e=>{if(e.target instanceof Element&&e.target.closest('dialog .st-close'))leave(e.target.closest('dialog'))},true)
const live=d=>!d.matches('[data-closing],.closing,[inert]')&&!(performance.now()-(leaving.get(d)??-Infinity)<600)
document.addEventListener('paste',e=>{
 const t=e.target,box=t instanceof Element?t.closest('dialog'):null
 if(document.body.dataset.activeSub!=='marks'||[...document.querySelectorAll('dialog[open]')].some(live)||(!box||live(box))&&t instanceof Element&&t.closest('input,textarea,select,[contenteditable=true]'))return
 const text=e.clipboardData?.getData('text/plain')||''
 if(!text.trim())return
 e.preventDefault();openPaste(text)
})

// ---------- Attendance table and calculator ----------

function openAttendanceTable(){
 let rows=(marksState.attendanceTable||[]).map(r=>({...r}))
 if(!rows.length)rows=[{id:S.uid('ar-'),from:'',marks:''}]
 ui.sheet({title:'Attendance marks table',actions:[{label:'Cancel'},{label:'Save table',primary:true,run:s=>{if(save())s.close()}}],content(body){
  const paint=()=>K.draw(body,'<div data-feature="F07x" class="f07-sheet"><p class="fx-note">Type the lowest attendance that earns each mark. This is your own table, and it is not an LPU rule the app knows.</p>'+rows.map((r,i)=>'<div class="f07-trow" data-id="'+esc(r.id)+'"><label class="f07-weight"><span>From</span><input class="fx-input" data-a="from" inputmode="decimal" aria-label="Row '+(i+1)+' attendance percent" value="'+esc(r.from)+'"><span>%</span></label><label class="f07-weight"><span>gives</span><input class="fx-input" data-a="marks" inputmode="decimal" aria-label="Row '+(i+1)+' marks" value="'+esc(r.marks)+'"><span>marks</span></label>'+K.button('Remove',{small:true,kind:'quiet',attrs:{'data-a':'drop','aria-label':'Remove row '+(i+1)}})+'</div>').join('')+'<div>'+K.button('Add row',{small:true,iconName:'plus',attrs:{'data-a':'add'}})+'</div><p class="st-error" role="alert"></p></div>')
  paint()
  const row=el=>rows.find(r=>r.id===el.closest('[data-id]').dataset.id)
  K.on(body,'input','input[data-a]',el=>{row(el)[el.dataset.a]=el.value})
  K.on(body,'click','button[data-a=drop]',el=>{const r=row(el);rows=rows.filter(x=>x!==r);paint()})
  K.on(body,'click','button[data-a=add]',()=>{const r={id:S.uid('ar-'),from:'',marks:''};rows.push(r);paint();body.querySelector('[data-id="'+r.id+'"] input').focus()})
 }})
 function save(){
  const full=rows.filter(r=>String(r.from).trim()!==''||String(r.marks).trim()!==''),clean=full.map(r=>({id:r.id,from:num(r.from),marks:num(r.marks)}))
  const problem=clean.some(r=>r.from===null||r.from<0||r.from>100||r.marks===null||r.marks<0)?'Use 0 to 100 for attendance, and a mark of 0 or more':new Set(clean.map(r=>r.from)).size<clean.length?'Two rows start at the same percentage':''
  if(problem){document.querySelector('dialog[open] .st-body [role=alert]').textContent=problem;return false}
  change('Attendance table saved',s=>{s.attendanceTable=clean.sort((a,b)=>b.from-a.from)})
  return true
 }
}
function openCalculator(){
 let rows=[{credits:'',points:''},{credits:'',points:''}]
 const past={cgpa:'',done:'',next:'',goal:''}
 ui.sheet({title:'Try a goal without courses',actions:[{label:'Close'}],content(body){
  body.innerHTML='<div data-feature="F07x" class="f07-sheet"><p class="fx-note">Nothing here is saved.</p><h3>TGPA from grades</h3><div class="f07-calc"></div><p class="f07-say" role="status" data-out="tgpa"></p><h3>TGPA needed for a CGPA</h3><div class="f07-calcgrid">'+[['cgpa','CGPA now'],['done','Credits done'],['next','Credits this term'],['goal','CGPA goal']].map(([k,l])=>'<label class="f07-field"><span>'+l+'</span><input class="fx-input" data-past="'+k+'" inputmode="decimal"></label>').join('')+'</div><p class="f07-say" role="status" data-out="need"></p></div>'
  const list=body.querySelector('.f07-calc'),out=k=>body.querySelector('[data-out='+k+']')
  const sums=()=>{
   const good=rows.map(r=>({credits:num(r.credits),points:num(r.points)})).filter(r=>r.credits>0&&r.points!==null&&r.points>=0&&r.points<=10),credits=good.reduce((n,r)=>n+r.credits,0)
   out('tgpa').textContent=credits?'TGPA '+R.showGpa(good.reduce((n,r)=>n+r.credits*r.points,0)/credits,marksState.rules)+' over '+plural(credits,'credit'):'Type credits and grade points'
   const[c,d,n,g]=['cgpa','done','next','goal'].map(k=>num(past[k]))
   const need=c!==null&&d!==null&&n>0&&g!==null?(g*(d+n)-c*d)/n:null
   out('need').textContent=need===null?'Fill all four':need<=0?'Any passing result reaches it':need>10?'Not reachable this term. Full marks give '+R.showGpa((c*d+10*n)/(d+n),marksState.rules):'You need TGPA '+(Math.ceil(need*100-1e-7)/100).toFixed(2)
  }
  const paint=()=>{list.innerHTML=rows.map((r,i)=>'<div class="f07-trow" data-row="'+i+'"><label class="f07-weight"><span>Credits</span><input class="fx-input" data-k="credits" inputmode="decimal" aria-label="Course '+(i+1)+' credits" value="'+esc(r.credits)+'"></label><label class="f07-weight"><span>Points</span><input class="fx-input" data-k="points" inputmode="decimal" placeholder="0–10" aria-label="Course '+(i+1)+' grade points" value="'+esc(r.points)+'"></label>'+K.button('Remove',{small:true,kind:'quiet',attrs:{'data-k':'drop','aria-label':'Remove course '+(i+1)}})+'</div>').join('')+K.button('Add course',{small:true,iconName:'plus',attrs:{'data-k':'add'}});sums()}
  paint()
  K.on(body,'input','input[data-k]',el=>{rows[+el.closest('[data-row]').dataset.row][el.dataset.k]=el.value;sums()})
  K.on(body,'input','[data-past]',el=>{past[el.dataset.past]=el.value;sums()})
  K.on(body,'click','button[data-k]',el=>{if(el.dataset.k==='add')rows.push({credits:'',points:''});else rows.splice(+el.closest('[data-row]').dataset.row,1);paint();list.querySelector('.f07-trow:last-of-type input')?.focus()})
 }})
}

// ---------- Buttons ----------

const tipFor=key=>suggestions(model()).find(t=>t.key===key)
const DO={
 paste:()=>openPaste(),newTerm:()=>addTerm(),table:()=>openAttendanceTable(),rules:showRules,bands:()=>{opened.add('rules');draw();focusSoon('[data-cut]')},
 page:(id,el)=>ui.menu(el,[{label:'Try a goal without courses',run:openCalculator},{label:'Attendance marks table',run:openAttendanceTable},{label:'Rules and grade bands',run:showRules}]),
 seen:()=>change('Review closed',s=>{s.migration={...s.migration,seen:true};delete s.cutoffsReview},{toast:false}),
 unsee:()=>{change('Review opened',s=>{s.migration={...s.migration,seen:false}},{toast:false});focusSoon('.f07-review button')},
 lpuAll:()=>useBands('LPU bands in use',R.BANDS,'lpu'),
 oldBands:()=>useBands('Old bands restored',{...R.BANDS,...marksState.cutoffsBefore.cutoffs},'custom'),
 lpu:g=>saveBand(g,R.BANDS[g]),
 band:(value,el,g)=>saveBand(g,value),
 tip:(key,el,act)=>{const t=tipFor(key);if(!t)return;if(act==='accept')accept[t.kind](t.id);else if(act==='edit')adjust[t.kind](t.id,el);else S.undo.run('Suggestion dismissed',()=>S.links.dismiss(key));if(act==='dismiss')draw()},
 tipAll:()=>{const m=model(),list=suggestions(m).filter(t=>t.kind==='subject').map(t=>S.subjects.get(t.id));change(plural(list.length,'course')+' added',()=>{m.term.subjects.push(...list.map(fromSubject))})},
 tipMore:()=>{allTips=!allTips;draw()},
 quick:id=>accept.subject(id),
 aim:(id,el,act)=>{
  if(act==='reset')return clearAims()
  if(act==='free')return setAim(id,null)
  const m=model(),at=R.step(m.plan.aims[id]||'D'),next=R.LADDER[Math.max(1,Math.min(7,at+(act==='up'?1:-1)))]
  setAim(id,next)
 },
 aimAll:(id,el)=>ui.menu(el,[...R.TARGETS].reverse().map(g=>({label:g==='D'?'Pass, D':g,run:()=>fillAims(g)})),'Set every aim to'),
 why:(id,el)=>whyPopover(el,id,{plan:true}),
 chip:(id,el,paper,g)=>whyPopover(el,id,{paper,target:g}),
 savePlan:()=>savePlan(),
 plan:(id,el,act)=>{if(act==='use')usePlan(id);else change('Plan deleted',s=>{s.scenarios=s.scenarios.filter(p=>!same(p.id,id))})},
 planOff:()=>change('Plan is off',()=>{model().term.planOn=false}),
 planOn:()=>change('Plan is on',()=>{model().term.planOn=true},{toast:false}),
 useTop:v=>setGoal(goalKind(),+v),
 fix:id=>{const x=locate(id),issue=R.courseIssues(x.course,cuts())[0];openTerm(x.term);if(issue.code==='cutoffs-invalid')DO.bands();else focusSoon('[data-ref="mark:'+CSS.escape(id)+'"] '+(issue.code==='weights-not-100'?'[data-weight]':'.f07-issue button'))},
 weights:id=>focusSoon('[data-ref="mark:'+CSS.escape(id)+'"] [data-weight]'),
 parts:id=>partsSheet(id),details:id=>detailsForm(id),copy:(id,el)=>ui.menu(el,copyFrom(locate(id).course).map(x=>({label:short(x.course),detail:x.course.components.map(p=>p.label+' '+fmt(num(p.weight)||0)).join(', '),run:()=>copyWeights(id,x.course.id)})),'Copy weights from'),
 type:(id,el,type)=>{setType(id,type);if(type==='theory_practical')focusSoon('[data-ref="mark:'+CSS.escape(id)+'"] [data-weight]')},
 retype:(id,el,type)=>edit(id,'is now '+TYPE_NAMES[type],c=>{c.type=type}),
 role:(id,el,role)=>{const hit=locatePart(id);if(hit)edit(hit.course.id,hit.part.label+' confirmed',c=>{hit.part.role=role;const type=R.typeFromRoles(c);if(type)c.type=type})},
 max:(id,el)=>{
  const{part,course}=locatePart(id)
  ui.popover(el,(box,close)=>{
   box.innerHTML='<form class="f07-sheet" data-feature="F07x"><label class="f07-field"><span>'+esc(part.label)+' is out of</span><input class="fx-input" inputmode="decimal" value="'+esc(part.total)+'"></label><small class="st-error" role="alert"></small><button class="fx-btn primary" type="submit"><span>Confirm</span></button></form>'
   box.querySelector('form').addEventListener('submit',e=>{
    e.preventDefault();const v=num(box.querySelector('input').value)
    if(!(v>0)||v<num(part.scored)){box.querySelector('[role=alert]').textContent='Use at least '+fmt(num(part.scored));return}
    close();withNews(course.id,short(course)+' '+part.label+' is out of '+fmt(v),()=>edit(course.id,part.label+' is out of '+fmt(v),()=>{part.total=v;delete part.totalAssumed}))
   })
  },{label:'Confirm the maximum'})
 },
 attempt:id=>addAttempt(id),
 dropAttempt:id=>{const hit=locateAttempt(id);if(hit)edit(hit.course.id,hit.attempt.kind+' deleted',c=>{c.attempts=c.attempts.filter(a=>a!==hit.attempt);if(!c.attempts.length&&c.firstAttempt)delete c.firstAttempt})},
 samePaper:(id,el,role)=>{const hit=locateAttempt(id),p=firstPaper(hit.course,role);edit(hit.course.id,paperName(role)+' copied',()=>{hit.attempt.papers[role]={scored:p.scored,total:p.total,...(p.totalAssumed&&{totalAssumed:true})}})},
 before:id=>edit(id,'attempts confirmed',c=>{delete c.attemptsReview}),
 reexam:id=>{const c=locate(id).course;S.open({feature:'exams',action:'add',fields:{subject:short(c),cat:'reappear',kind:'end',mode:R.courseType(c)==='practical'?'practical':'theory'}})}
}
K.on(host,'click','[data-do]',(el,e)=>{const[name,...rest]=el.dataset.do.split(':');e.preventDefault();DO[name](el.dataset.id,el,...rest)})

// ---------- Other features ----------

Object.assign(S.records,{
 component:{label:'Marks',feature:'marks',search:false,list:()=>everyCourse().flatMap(x=>x.course.components.map(c=>({...c,course:short(x.course)}))),title:c=>c.course+' '+c.label,subject:c=>c.course,detail:c=>R.entered(c)?fmt(num(c.scored))+'/'+fmt(num(c.total)):'Not entered'},
 attempt:{label:'Marks',feature:'marks',search:false,list:()=>everyCourse().flatMap(x=>(x.course.attempts||[]).map(a=>({...a,course:short(x.course)}))),title:a=>a.course+' '+a.kind,subject:a=>a.course,detail:a=>a.kind}
})
S.onOpen('marks',target=>{
 const id=target.id,hit=target.kind==='component'?locatePart(id):target.kind==='attempt'?locateAttempt(id):target.kind==='mark'?locate(id):target.kind==='term'?{term:termOf(id)}:null
 if(hit?.term)openTerm(hit.term)
 paint()
 if(target.action==='paste')openPaste()
})
function openEntry(examId){
 const e=S.record('exam',examId),linked=e&&linkOf(e),hit=linked||e&&matchOf(e)
 S.open({feature:'marks'})
 if(!hit){showToast('Link this exam to a course in Marks first','info');return false}
 if(!linked)linkExam(examId,{kind:hit.kind,id:hit.id})
 return focusScore(hit.kind==='attempt'?'att:'+hit.id+':'+partRole(e):'comp:'+hit.id)
}
// The need for the end paper an exam stands for. Any other exam gives null.
function needFor(examId,target='D'){
 const e=S.record('exam',examId),hit=e&&linkOf(e);if(!hit)return null
 const paper=hit.kind==='attempt'?partRole(e):R.roleIn(hit.part);if(!ROLE_ORDER.includes(paper))return null
 const need=R.need(hit.course,hit.kind==='attempt'?hit.attempt:null,paper,target,cuts(),marksState.rules)
 if(['no-paper','entered'].includes(need.status))return null
 const n={paper,...need}
 return{need,text:paperName(paper)+' '+needMarks(n)+' '+(target==='D'?'to pass':'for '+target)+' · '+ruleText(n)+(need.assumes.length?' · assumes '+need.assumes.join(', '):''),courseId:hit.course.id,...(hit.kind==='attempt'?{attemptId:hit.id}:{componentId:hit.id})}
}
S.marks={needFor,openEntry,openAttendanceTable,suggestAttendance,link:linkExam,linkFor:id=>{const e=S.record('exam',id),h=e&&linkOf(e);return h?{kind:h.kind,id:h.id,courseId:h.course.id,linkId:h.linkId}:null},
 aimFor:id=>{const e=S.record('exam',id),h=e&&linkOf(e);return h?model().plan.aims[h.course.id]||null:null},
 standing(){const m=model();return{term:m.term?.name||null,tgpa:m.tgpa,cgpa:m.cgpa,range:m.range}},openPaste}
S.facts.register('exam','need',exam=>{const n=needFor(exam.id);return n?[{text:n.text,tone:n.need.status==='needed'||n.need.status==='secured'?'':'warn',open:'mark:'+n.courseId}]:[]})
S.commands.register({id:'marks-paste',title:'Paste portal marks',words:'import ums grades result',run:()=>{S.open({feature:'marks'});openPaste()}})
S.commands.register({id:'marks-goal',title:'Set a TGPA or CGPA goal',words:'marks target gpa aim',run:()=>{S.open({feature:'marks'});focusSoon('[data-goalvalue]')}})
S.keys.register({key:'g',scope:'marks',label:'Set a goal',run:()=>focusSoon('[data-goalvalue]')})
S.keys.register({key:'n',scope:'marks',label:'Add a course',run:()=>{const t=model().term;if(t){openTerm(t);focusSoon('[data-add="'+CSS.escape(t.id)+'"] [name=name]')}}})
S.keys.register({key:'p',scope:'marks',label:'Paste portal marks',run:()=>openPaste()})

// ---------- Older names ----------

const counted=c=>R.courseResult(c,cuts(),marksState.rules)
const sittingOf=c=>{const list=c.attempts||[],last=list.findLast(a=>Object.values(a.papers).some(R.entered));return R.sitting(c,last||null,marksState.rules)}
function progress(c){
 const parts=sittingOf(c).filter(p=>p.weight>0),sum=(l,f)=>l.reduce((n,p)=>n+f(p),0),done=parts.filter(R.entered)
 const earned=sum(done,p=>R.share(p)*p.weight),enteredWeight=sum(done,p=>p.weight),totalWeight=sum(parts,p=>p.weight),pendingWeight=totalWeight-enteredWeight
 return{earned,enteredWeight,pendingWeight,totalWeight,hasComponents:c.components?.length>0,complete:c.components?.length>0&&!pendingWeight&&Math.abs(totalWeight-100)<=.01,maxPossible:earned+pendingWeight}
}
const gradeRows=list=>(list||[]).map(c=>{const r=counted(c);return{credits:c.credits,grade:r.counted,label:r.label}})
const attemptsLeft=c=>{const r=counted(c);return Math.max(0,r.allowed-r.used)}
const isImprovable=c=>{const g=counted(c).counted;return!c.locked&&!!g&&g!=='S'&&R.POINTS[g]<(num(marksState.improveThreshold)??7)&&attemptsLeft(c)>0}
const partChange=(id,field,value)=>{
 const hit=locatePart(id);if(!hit)return
 if(field==='label'){edit(hit.course.id,'component renamed',()=>{hit.part.label=value});return true}
 const v=value===''||value===null?null:Number(value),other=num(field==='scored'?hit.part.total:hit.part.scored)
 const error=v===null?'':!(v>=0)?'Enter a valid nonnegative number':field==='weight'&&v>100?'Weight must be between 0 and 100':field==='total'&&(v<=0||other!==null&&v<other)?'Total must be positive and at least the score':field==='scored'&&other!==null&&v>other?'Score cannot exceed total marks':''
 if(error){showToast(error,'warning');return false}
 edit(hit.course.id,hit.part.label+' changed',()=>{hit.part[field]=v})
 return true
}
const planLegacy=(kind,term)=>{
 const m=model(),scope=kind==='cgpa'?m.all:m.all.filter(x=>x.term===term),goal=num(kind==='cgpa'?marksState.targetCGPA:term?.targetSGPA),g=R.gpa(scope,m.r)
 if(goal===null||!g.credits)return null
 const was=marksState.goalKind;marksState.goalKind=kind
 const p=buildPlan({...m,term,mine:scope});marksState.goalKind=was
 return{target:goal,totalCredits:g.credits,rows:p.lines.map(x=>({sem:x.term,subj:x.course,neededGrade:p.grades[x.id],credits:num(x.credits)||0,progress:progress(x.course)})),improvable:retakes({...m,all:scope}),gradedCredits:g.graded,currentSGPA:g.value,currentCGPA:g.value,maxCGPA:p.top,possible:goal<=(p.top??0)+1e-9}
}
const paste=()=>openPaste()
Object.assign(window,{
 loadMarksState:load,renderMarks:draw,computeSGPA:list=>R.gpa(gradeRows(list),rules()).value,computeOverallCGPA:()=>R.gpa(model().all,rules()).value,
 marksEffectiveWeight:(c,p)=>sittingOf(c).find(x=>x.id===p.id)?.weight??0,marksComponentContribution:(c,p)=>R.share(p)*(sittingOf(c).find(x=>x.id===p.id)?.weight??0),marksComponentEntered:R.entered,
 marksSubjectProgress:progress,deriveGradeFromMarks:total=>total<40-1e-9?'E':R.gradeBand(total,cuts(),marksState.rules),marksNeededForGrade:g=>g==='D'?40:num(cuts()[g]),marksEffectiveGrade:c=>counted(c).counted,
 marksPassFailVerdict(c){
  const r=counted(c),e=r.attempts.findLast(a=>a.complete)||r.first,ete=e.checks.find(k=>k.id==='theory-30')||e.checks.find(k=>k.id==='practical-30')
  if(!ete?.entered)return null
  return{pass:e.status==='pass',total:e.total,req1:e.checks[0].ok===true,optionA:ete.alone>=.3-1e-9,optionB:(ete.combined??0)>=.3-1e-9,etePct:ete.alone*100,combinedPct:(ete.combined??ete.alone)*100,complete:e.complete,reappear:R.FAILS.includes(r.counted)}
 },
 marksGradeOptions:selected=>'<option value="">Auto</option>'+GRADES.map(g=>'<option value="'+esc(g)+'"'+(g===selected?' selected':'')+'>'+esc(g)+'</option>').join(''),
 marksChancesLeft:attemptsLeft,marksAttemptKind:c=>R.FAILS.includes(counted(c).counted)?'reappear':'improvement',marksAttemptWord:(c,caps)=>{const w=R.FAILS.includes(counted(c).counted)?'reappear':'improve';return caps?w[0].toUpperCase()+w.slice(1):w},
 marksIsImprovable:isImprovable,marksIsSettled:c=>!!counted(c).counted&&!isImprovable(c),marksRetakeLadder:c=>{const o=R.retakeOptions(model().all.map(x=>({courseId:x.id,credits:x.credits,grade:x.grade,eligible:x.course.id===c.id})),null,cuts(),marksState.rules)[0];return(o?.steps||[]).map(s=>({grade:s.grade,gp:R.POINTS[s.grade],gain:s.gain,note:s.grade==='D'?'just pass':''}))},
 setPlannedRetake:(t,id,g)=>edit(id,'retake plan changed',c=>{c.plannedRetake=g||null}),setSubjectDifficulty:(t,id,v)=>edit(id,'difficulty changed',c=>{c.difficulty=Number(v)}),marksPlannedGrade:c=>R.step(c.plannedRetake)>R.step(counted(c).counted)?c.plannedRetake:counted(c).counted,
 marksCalibrateCutoffs:()=>R.calibrate(everyCourse().map(x=>x.course),cuts(),marksState.rules),showCalibrateModal:()=>DO.bands(),
 applyCalibration(){const b=R.calibrate(everyCourse().map(x=>x.course),cuts(),marksState.rules).brackets;for(const g of Object.keys(b))if(b[g].estimate!==null)saveBand(g,b[g].estimate)},
 marksAllocateTargets:(items,fixed,required)=>R.planTargets(items.map(i=>({id:i.subj.id,credits:i.subj.credits,difficulty:i.subj.difficulty,floor:'E',ceil:R.bounds(i.subj,null,cuts(),marksState.rules).high})),fixed,required),
 marksBuildOpenRows:(items,fixed,required)=>{const p=/** @type {any} */(window).marksAllocateTargets(items,fixed,required);return{feasible:p.feasible,rows:items.map(i=>({...i,neededGrade:p.grades[i.subj.id]}))}},
 marksPlanSemester:t=>planLegacy('tgpa',t),marksPlanOverall:()=>planLegacy('cgpa',model().term),
 marksScenarioEligible:c=>!counted(c).counted||isImprovable(c),marksScenarioGradeOf:c=>model().plan.aims[c.id]||counted(c).counted,marksScenarioCompute(){const m=model(),v=savedValue(m,{grades:m.plan.aims}).value,at=m.cgpa.value;return{cgpa:v,credits:m.cgpa.credits,current:at,delta:v!==null&&at!==null?v-at:null,changed:Object.values(m.plan.aims).filter(Boolean).length}},
 toggleScenarioMode:()=>{const t=model().term;if(t)DO[t.planOn===false?'planOn':'planOff']()},marksScenarioSet:(id,g)=>setAim(id,g||null),marksScenarioReset:clearAims,marksScenarioPreset:(kind,g)=>R.step(g)>0?fillAims(g):clearAims(),marksScenarioSave:savePlan,marksScenarioLoad:usePlan,marksScenarioDelete:id=>DO.plan(id,null,'remove'),marksScenarioApply:savePlan,renderScenarioPanel:draw,
 marksCode:short,marksNextAction:()=>{const o=nextNeed(model());return o?short(o.x.course)+' '+paperName(o.needs[0].paper)+' '+needMarks(o.needs[0]):''},toggleMarksSimpleMode:()=>{opened.add('ledger');draw()},
 setOverallTarget:v=>setGoal('cgpa',num(v)),togglePlanWithRetakes:on=>change('Planned retakes changed',s=>{s.planWithRetakes=!!on}),showAddSemesterModal:addTerm,renameSemester:(id,name)=>{const t=termOf(id);if(t&&name?.trim())change('Term name changed',()=>{t.name=name.trim()})},deleteSemester:removeTerm,
 setSemesterTarget:(id,v)=>{const t=termOf(id);if(t)change('TGPA goal changed',s=>{t.targetSGPA=num(v);s.goalKind='tgpa'})},addSubject:id=>{const t=termOf(id);if(t){openTerm(t);focusSoon('[data-add="'+CSS.escape(t.id)+'"] [name=name]')}},deleteMarksSubject:(t,id)=>removeCourse(id),
 toggleSubjectLocked:(t,id)=>edit(id,'lock changed',c=>{c.locked=!c.locked}),updateChancesUsed:(t,id,v)=>edit(id,'attempts changed',c=>{c.attemptsBefore=Math.max(0,(num(v)||0)-(c.attempts||[]).filter(a=>a.kind==='reappear'&&Object.values(a.papers).every(R.entered)).length);delete c.attemptsReview}),
 updateSubjectCredits:(t,id,v)=>setCourseField(id,'credits',num(v)),setManualGrade:(t,id,g)=>setGrade(id,g),toggleReappear:(t,id)=>addAttempt(id),toggleReappearMode:(t,id)=>addAttempt(id),toggleSubjectExpand:id=>S.open({kind:'mark',id}),
 updateComponent:(t,c,id,field,value)=>partChange(id,field,value),addComponent:(t,id)=>edit(id,'component added',c=>{c.components.push(newPart('New component','ca',0))}),deleteComponent:(t,cid,id)=>edit(cid,'component deleted',c=>{c.components=c.components.filter(p=>!same(p.id,id))}),
 applyComponentPreset:(t,id,key)=>{const type={theoryMte:'theory',theoryNoMte:'theoryNoMte',practical:'practical'}[key];if(type)setType(id,type)},changeMarksThreshold:showRules,editCutoffs:()=>DO.bands(),showImportMarksModal:paste,previewImportMarks:paste,applyImportMarks:paste,
 statusBadgeForSubject:c=>badge(counted(c).label),renderComponentEditor:(t,c)=>{const x=model().all.find(y=>y.id===String(c.id));return x?courseHtml(x):''}
})

load();paint()
S.on([KEY,'exams_v1','attendanceState_v1','study_subjects_v1','study_links_v1','study_term_v1'],draw)
S.onRefresh(['exams_v1','attendanceState_v1','study_subjects_v1','study_links_v1'],draw)
})()
