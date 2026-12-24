// Marks: where the student stands, what each paper needs, and one ledger to edit it all.
;(()=>{
const S=Study,ui=S.ui,K=S.kit,R=S.marksRules,P=S.planner,esc=ui.esc,plural=ui.plural,fmt=R.fmt
const KEY='marksState_v1',LINK='exam-component'
const GRADES=['O','A+','A','B+','B','C','D','E','F','G','I','S'],ZERO=['E','F','G','I']
const TYPES=[['theory','Theory'],['theoryNoMte','Theory, no MTE'],['theory_practical','Theory + practical'],['practical','Practical only']]
const TYPE_NAMES={theory:'Theory',theory_practical:'Theory + practical',practical:'Practical only'}
const ROLES=[['attendance','Attendance'],['ca','CA'],['mte','MTE'],['ete','ETE, theory'],['practical','End-term practical']]
const DIFFICULTY=[[1,'Easy'],[2,'Light'],[3,'Normal'],[4,'Hard'],[5,'Very hard']]
const UNCONFIRMED='Not confirmed by LPU rules',WEIGHT='A weight is how many of the 100 course marks a component carries.'
/** @type {[string,string,any[]][]} */
const RULES=[
 ['combinedMethod','ETE + MTE combined for the 30% rule',[['weightage','By weightage'],['raw','By raw marks']]],
 ['boundary','A total between two bands',[['exact','Compare the exact total'],['round','Round to a whole mark first']]],
 ['retake30','The 30% rule on a retake paper',[['apply','Applies'],['waive','Does not apply']]],
 ['attemptsAllowed','Reappear attempts before F',Array.from({length:10},(_,i)=>[i+1,String(i+1)])],
 ['gpaDisplay','TGPA and CGPA display',[['round','Rounded to 2 decimals'],['truncate','Cut at 2 decimals']]],
 ['practicalRetakeMte','MTE weight on a theory + practical retake',[['spread','Shared by both papers'],['exclude','Moves to the ETE']]]
]
const SHORT={combinedMethod:'ETE + MTE method',boundary:'total boundary',retake30:'30% rule on retakes',attemptsAllowed:'attempts before F',gpaDisplay:'GPA display'}
const METHOD={weightage:'by weightage',raw:'by raw marks'}
// The owner confirmed every default except the MTE split on a practical retake.
const settled=k=>k!=='practicalRetakeMte',own=k=>!same(rules()[k],R.DEFAULTS[k])
const standingOf=k=>own(k)?'Your choice'+(settled(k)?', the confirmed rule is '+RULES.find(x=>x[0]===k)[2].find(o=>same(o[0],R.DEFAULTS[k]))[1].toLowerCase():', '+UNCONFIRMED.toLowerCase().replace('lpu','LPU')):settled(k)?'Confirmed':UNCONFIRMED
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
// The subject's colour beside its course, as in Schedule and Exams.
const dot=c=>'<i class="f07-dot" style="background:'+esc(S.subjects.color(short(c)))+'" aria-hidden="true"></i>'
const longName=c=>{const at=String(c.name).indexOf(':');return at>0?c.name.slice(at+1).trim():subjectOf(c)?.name||''}
const everyCourse=()=>marksState.semesters.flatMap(term=>term.subjects.map(course=>({term,course})))
const locate=id=>everyCourse().find(x=>same(x.course.id,id))||null
const locatePart=id=>everyCourse().flatMap(x=>x.course.components.map(part=>({...x,part}))).find(x=>same(x.part.id,id))||null
const locateAttempt=id=>everyCourse().flatMap(x=>(x.course.attempts||[]).map(attempt=>({...x,attempt}))).find(x=>same(x.attempt.id,id))||null
const termOf=id=>marksState.semesters.find(t=>same(t.id,id))||null

const titleOf=c=>short(c)+(longName(c)?' ('+longName(c)+')':'')
// Names such as "Reappear 2", counted within each kind.
function tryNames(res){const n={reappear:0,improvement:0};return Object.fromEntries(res.attempts.map(t=>[t.id,(t.kind==='reappear'?'Reappear ':'Improvement ')+(++n[t.kind])]))}
const resultOf=c=>R.courseResult(c,cuts(),marksState.rules),stageOf=c=>R.standing(c,cuts(),marksState.rules)
const listed=list=>list.length>1?list.slice(0,-1).join(', ')+' and '+list.at(-1):list[0]||''

// Older readers use these fields, so they follow the attempts.
function project(c){
 const r=R.courseResult(c,cuts(),marksState.rules)
 for(const a of c.attempts||[])a.kind=r.attempts.find(t=>t.id===a.id).kind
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
  return{term,course,id:String(course.id),res,st:R.standing(course,cuts(),r,res),credits:course.credits,grade:res.counted,label:res.label,attempt,open:!!attempt||!res.counted}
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
const gradeName=g=>g==='D'?'Pass':g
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
// A reappear or improvement exam stands for an attempt, never for a part of the first sitting.
const isRetake=exam=>['improvement','reappear'].includes(exam?.cat)
const linkedExams=(kind,id)=>S.links.for(kind,id,LINK).filter(l=>l.other.kind==='exam').map(l=>S.record('exam',l.other.id)).filter(e=>e&&!(kind==='component'&&isRetake(e)))
const linkedExam=(kind,id)=>linkedExams(kind,id)[0]||null
const partRole=exam=>exam.mode==='practical'?'practical':'ete'
// The paper of one course that an exam fills. A course with one end paper has only that one.
const paperOf=(exam,c)=>{const have=ROLE_ORDER.filter(r=>c.components.some(p=>R.roleIn(p)===r)),want=partRole(exam);return have.includes(want)?want:have.length===1?have[0]:null}
const coursesOf=exam=>everyCourse().filter(({course})=>exam.subjectId&&course.subjectId===exam.subjectId||short(course).toLowerCase()===String(exam.subject||'').toLowerCase())
function linkOf(exam){
 for(const l of S.links.for('exam',exam.id,LINK)){
  if(l.other.kind==='component'&&!isRetake(exam)){const hit=locatePart(l.other.id);if(hit)return{...hit,kind:'component',id:hit.part.id,linkId:l.id}}
  if(l.other.kind==='attempt'){const hit=locateAttempt(l.other.id);if(hit)return{...hit,kind:'attempt',id:hit.attempt.id,linkId:l.id}}
 }
 return null
}
// One clear partner for an exam that is not linked yet.
function matchOf(exam){
 const courses=coursesOf(exam),hit=courses.at(-1)
 if(!hit)return null
 if(isRetake(exam)){
  const open=courses.flatMap(x=>{const attempt=R.openAttempt(x.course),role=paperOf(exam,x.course);return attempt&&role&&!R.entered(attempt.papers[role]||{})&&!takenBy(attempt.id,exam,x.course)?[{...x,attempt,kind:'attempt',id:attempt.id}]:[]})
  return open.length===1?open[0]:null
 }
 const kind=String(exam.kind||''),role=kind.startsWith('ca')?'ca':kind==='mid'?'mte':kind==='end'?partRole(exam):null
 const parts=role?hit.course.components.filter(c=>R.roleIn(c)===role):[]
 const part=parts.length===1?parts[0]:role==='ca'?parts.find(c=>new RegExp('\\bca\\s*-?'+kind.slice(2)+'\\b','i').test(c.label))||parts[+kind.slice(2)-1]:null
 return part&&!linkedExam('component',part.id)?{...hit,part,kind:'component',id:part.id}:null
}
// Another exam that already stands for the same paper of an attempt.
const takenBy=(id,exam,c)=>linkedExams('attempt',id).find(e=>!same(e.id,exam.id)&&paperOf(e,c)===paperOf(exam,c))
// The attempts an exam can stand for, newest first, and a new one when the course can take it. Nothing is saved until link runs.
function triesFor(examId){
 const e=S.record('exam',examId),out=[]
 if(!e||e.cat==='competitive'||!isRetake(e)&&e.kind!=='end')return out
 const list=coursesOf(e).reverse(),where=x=>list.length>1?' · '+x.term.name:''
 for(const x of list){
  const c=x.course,role=paperOf(e,c);if(!role)continue
  const res=resultOf(c),st=stageOf(c),names=tryNames(res),at=short(c),old=[]
  for(const a of [...(c.attempts||[])].reverse()){
   const p=a.papers[role]||{},done=R.entered(p),other=takenBy(a.id,e,c)
   old.push({course:c,label:at+' '+names[a.id],detail:paperName(role)+(done?' '+fmt(num(p.scored))+'/'+fmt(num(p.total))+' entered':' waits for its mark')+(other?', linked to '+S.records.exam.title(other)+', '+ui.date(other.date):'')+where(x),free:!done&&!other,link:()=>linkExam(examId,{kind:'attempt',id:a.id})})
  }
  // One attempt at a time, as in the ledger. An exam that is no retake gets a new one only beside marks that are already in.
  const kind=nextKind(c,isRetake(e)?e.cat:'reappear')
  if(!R.openAttempt(c)&&(isRetake(e)||kind&&R.entered(c.components.find(p=>R.roleIn(p)===role))))
   out.push(kind?{course:c,label:'Add '+at+' '+nextName(res,kind),detail:'A new attempt. The first sitting stays as it is'+where(x),brief:'new'+where(x),free:true,link:()=>linkNewTry(examId,c.id,kind)}
    :{course:c,label:'Change the attempt limit of '+at,detail:'All '+plural(st.allowed,'reappear attempt')+' are used'+where(x),limit:true,link:()=>{S.open({feature:'marks'});limitForm(c.id);return{ok:false}}})
  out.push(...old)
 }
 return out
}
const nextKind=(c,fallback)=>{const st=stageOf(c);return st.kind||(st.fail?null:fallback)}
const nextName=(res,kind)=>(kind==='reappear'?'Reappear ':'Improvement ')+(res.attempts.filter(t=>t.kind===kind).length+1)
const newTry=(c,kind)=>({id:S.uid('at-'),kind,papers:Object.fromEntries(ROLE_ORDER.filter(r=>c.components.some(p=>R.roleIn(p)===r)).map(r=>[r,{scored:null,total:null}])),source:'entered',createdAt:Date.now()})
function linkNewTry(examId,courseId,kind){
 const c=locate(courseId).course,a=newTry(c,kind)
 const u=change(short(c)+' '+nextName(resultOf(c),kind)+' added and linked to '+examName(examId)+'. The first sitting stays as it is.',()=>{const own=locate(courseId).course;own.attempts=[...(own.attempts||[]),a];linkExam(examId,{kind:'attempt',id:a.id})})
 draw()
 return{...u,id:a.id}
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
  const have=new Set(m.all.flatMap(x=>[x.course.subjectId,x.course.unlinkedFrom,subjectOf(x.course)?.id]).filter(Boolean))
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
  const done=hit.kind==='attempt'?R.entered(hit.attempt.papers[paperOf(e,hit.course)]||{}):R.entered(hit.part)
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
const examName=id=>{const e=S.record('exam',id);return e?S.records.exam.title(e):'Exam'}
const targetName=t=>{const hit=t.kind==='attempt'?locateAttempt(t.id):locatePart(t.id);return hit?short(hit.course)+' '+(t.kind==='attempt'?tryNames(resultOf(hit.course))[t.id]:hit.part.label+' marks'):'Marks'}
// An exam has one place in Marks, so a new link replaces the old one.
function linkExam(examId,target){
 const e=S.record('exam',examId),old=S.links.for('exam',examId,LINK),kept=old.find(l=>l.other.kind===target.kind&&same(l.other.id,target.id))
 if(isRetake(e)&&target.kind==='component')return{ok:false,problem:'A retake exam belongs to an attempt'}
 if(kept&&old.length===1)return{ok:true,link:kept,id:target.id}
 const first=isRetake(e)&&old.map(l=>l.other.kind==='component'&&locatePart(l.other.id)).find(Boolean)
 const u=S.undo.run(examName(examId)+' linked to '+targetName(target)+(first?', not to the first sitting. '+first.part.label+(R.entered(first.part)?' '+fmt(num(first.part.scored))+'/'+fmt(num(first.part.total)):'')+' stays as it is.':''),()=>{
  for(const l of old)S.links.remove(l.id)
  return S.links.add(LINK,{kind:'exam',id:examId},target,{toast:false}).link
 })
 draw()
 return{...u,link:u.result,id:target.id}
}
const adjust={
 subject:id=>{const s=S.subjects.get(id),t=model().term;if(!s||!t)return;drafts[t.id]={name:s.code+(s.name?': '+s.name:''),credits:s.credits??'',type:typeOfSubject(s)};openTerm(t);focusSoon('[data-add="'+CSS.escape(t.id)+'"] [name=name]')},
 attendance:id=>focusScore('comp:'+suggestAttendance(id)?.componentId),
 enter:(id,el)=>pickPart(el,id),
 link:(id,el)=>pickPart(el,id)
}
// Lists every paper an exam can stand for.
function pickPart(anchor,examId){
 const e=S.record('exam',examId),items=isRetake(e)?triesFor(examId).map(o=>({label:o.label,detail:o.detail,run:()=>{o.link()}})):model().all.filter(x=>x.open||x===model().all.at(-1)).flatMap(x=>[...x.course.components.filter(c=>R.roleIn(c)!=='attendance').map(c=>({label:short(x.course)+' '+c.label,run:()=>linkExam(examId,{kind:'component',id:c.id})})),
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
  '<small class="st-error" role="alert" id="f07-start-why"></small><div class="fx-actions"><button class="fx-btn primary" type="submit"><span>Start term</span></button>'+doButton('Paste portal marks','paste')+'</div></form>',{title:'Start with this term',cls:'f07-first'})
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
  '<div class="f07-goal"><div class="f07-goalrow"><span>Goal</span>'+K.seg('goal',[{id:'tgpa',label:'TGPA'},{id:'cgpa',label:'CGPA'}],plan.kind,'Goal type')+'<input class="fx-input" data-goalvalue inputmode="decimal" autocomplete="off" aria-label="'+(plan.kind==='cgpa'?'CGPA':'TGPA')+' goal out of 10" placeholder="None" value="'+esc(errors.goal?.text??goal??'')+'"'+(errors.goal?' aria-invalid="true" aria-describedby="f07-goal-why"':'')+'></div>'+(errors.goal?'<small class="st-error" role="alert" id="f07-goal-why">'+esc(errors.goal.why)+'</small>':'')+
  (range.low!==null?'<div class="f07-range">'+K.meter({value:range.low,planned:range.high-range.low,target:plan.kind==='tgpa'&&goal!==null?goal:0,max:10,label:range.high-range.low<.005?'TGPA for this term is settled at '+R.showGpa(range.low,m.r):'TGPA for this term can end between '+R.showGpa(range.low,m.r)+' and '+R.showGpa(range.high,m.r)})+'<p class="fx-note">'+(range.high-range.low<.005?'TGPA for this term is settled at '+R.showGpa(range.low,m.r):'This term can end between <b>'+R.showGpa(range.low,m.r)+'</b> and <b>'+R.showGpa(range.high,m.r)+'</b>')+'</p></div>':'')+'</div></div>',{cls:'f07-stand'})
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
 return'<li class="f07-line" data-id="'+esc(x.id)+'"><div class="f07-who">'+dot(x.course)+'<button type="button" class="f07-link" data-open="mark:'+esc(x.id)+'">'+name+'</button><small>'+esc([longName(x.course),x.attempt?x.attempt.kind:'',exam?ui.date(exam.date):''].filter(Boolean).join(' · '))+'</small></div>'+
  '<div class="f07-aim" role="group" aria-label="Aim for '+name+'">'+K.button('−',{small:true,attrs:{'data-do':'aim:down','data-id':x.id,'aria-label':'Lower the aim for '+name,disabled:at<=1}})+
  '<span>'+(aim?'aim <b>'+esc(aim)+'</b>':'<b>Pass</b>')+'</span>'+K.button('+',{small:true,attrs:{'data-do':'aim:up','data-id':x.id,'aria-label':'Raise the aim for '+name,disabled:at>=7}})+'</div>'+
  '<div class="f07-text">'+text+'</div><div class="f07-tail">'+(pin?doButton('Held','aim:free',x.id,{small:true,kind:'quiet',attrs:{'aria-label':'Stop holding '+name+' at '+aim,title:'Let the plan choose this aim'}}):'')+doButton('Why','why',x.id,{small:true,kind:'quiet',attrs:{'aria-label':'Why '+name+' needs this'}})+'</div></li>'
}
const examOrder=(a,b)=>(examFor(a)?.date||'9999').localeCompare(examFor(b)?.date||'9999')
function planHtml(m){
 const{plan}=m,unit=plan.kind==='cgpa'?'CGPA':'TGPA'
 if(!m.all.length)return''
 if(!plan.on)return K.panel('<p class="fx-note">The plan is off. Need chips stay in the ledger.</p>',{title:'Plan',actionsHtml:doButton('Turn plan on','planOn',null,{small:true}),cls:'f07-plan off'})
 const lines=[...plan.lines].sort(examOrder),options=retakes(m),held=heldBack(m,options)
 if(!lines.length&&!options.length&&!held.length&&!(marksState.scenarios||[]).length)return''
 const floor=n=>Math.floor(n*100+1e-7)/100
 const reach=plan.goal===null?'':plan.top!==null&&plan.goal>plan.top+1e-9?'<p class="f07-reach fx-warn">Highest possible is '+floor(plan.top).toFixed(2)+' '+doButton('Use '+floor(plan.top).toFixed(2),'useTop',String(floor(plan.top)),{small:true})+'</p>'
  :!plan.feasible?'<p class="f07-reach fx-warn">The aims you hold stop the plan at '+R.showGpa(plan.met,m.r)+'. Reset them to reach '+fmt(plan.goal)+'.</p>':''
 return K.panel(
  reach+
  (lines.length?'<ul class="f07-lines">'+lines.map(x=>lineHtml(m,x)).join('')+'</ul>':'<p class="fx-note">Every course has a grade.</p>')+
  (moved.length?'<p class="f07-moved" role="status">'+moved.map(x=>esc(x.code)+' aim '+esc(x.from)+' → '+esc(x.to)).join(' · ')+'</p>':'')+
  '<div class="f07-foot"><p>'+(plan.met!==null?'If every aim is met, '+unit+' is <b>'+R.showGpa(plan.met,m.r)+'</b> '+badge('Est.'):lines.length?'Set a goal above to give each course an aim.':'')+'</p><div class="fx-actions">'+
  (plan.pinned?doButton('Reset aims','aim:reset',null,{small:true}):'')+doButton('Set all aims','aimAll',null,{small:true,kind:'quiet'})+doButton('Save plan','savePlan',null,{small:true,kind:'quiet'})+doButton('Turn plan off','planOff',null,{small:true,kind:'quiet'})+'</div></div>'+
  '<p class="fx-note">Save plan keeps these aims and planned retakes to compare later. It never changes actual grades.</p>'+
  retakeHtml(m,options,held)+savedHtml(m),{title:'Plan',actionsHtml:'<p class="f07-news" role="status"'+(news?' title="'+esc(news)+'"':'')+'>'+esc(news)+'</p>',cls:'f07-plan'})
}
const lowGrades=m=>{const min=num(marksState.improveThreshold)??7;return m.all.filter(x=>!x.open&&x.grade!=='S'&&(R.POINTS[x.grade]??10)<min)}
function retakes(m){
 const low=new Set(lowGrades(m))
 const rows=m.all.map(x=>({courseId:x.id,credits:x.credits,grade:x.grade,course:x.course,x,eligible:low.has(x)&&!x.course.locked&&!!x.st.kind}))
 return R.retakeOptions(rows,num(marksState.targetCGPA),cuts(),marksState.rules)
}
// Low grades that get no suggestion, with the reason and the way out.
const heldBack=(m,options)=>lowGrades(m).filter(x=>!options.some(o=>o.courseId===x.id)).map(x=>({x,
 ...(x.course.locked?{why:'Locked in planning details, so no retake is suggested',act:['Unlock','unlock']}
  :!x.st.kind?{why:'All '+plural(x.st.allowed,'reappear attempt')+' are used',act:['Change limit','limit']}
  :!(num(x.credits)>0)?{why:'Its credits are missing, so the gain is unknown',act:['Open course','goto']}
  :{why:'Full marks on a retake would not raise this grade',act:null})}))
const fromGrade=x=>(x.label==='Actual'?'':'≈ ')+x.grade
function retakeHtml(m,options,held){
 if(!options.length&&!held.length)return''
 return'<details data-key="retakes"'+(opened.has('retakes')?' open':'')+'><summary>Improve an old grade <span class="fx-note">'+[options.length&&plural(options.length,'course'),held.length&&held.length+' not suggested'].filter(Boolean).join(', ')+'</span></summary><p class="fx-note">A planned retake only changes the CGPA in this plan. Your grade stays until you add an attempt or enter the new grade.</p><ul class="fx-list">'+options.map(o=>{
  const{course}=locate(o.courseId),x=m.all.find(y=>y.id===o.courseId)
  return'<li class="fx-row" data-id="'+esc(o.courseId)+'"><div class="grow"><span class="title">'+esc(short(course))+' '+esc(fromGrade(x))+' → '+esc(o.to)+' '+badge(x.label)+'</span><span class="fx-note">CGPA +'+o.gain.toFixed(2)+(o.reaches?', reaches your CGPA goal alone':'')+'</span></div><label class="f07-inline"><span>Plan a retake for</span><select class="fx-input" data-retake="'+esc(o.courseId)+'"><option value="">None</option>'+o.steps.map(s=>'<option value="'+esc(s.grade)+'"'+(course.plannedRetake===s.grade?' selected':'')+'>'+esc(s.grade)+' (+'+s.gain.toFixed(2)+')</option>').join('')+'</select></label></li>'
 }).join('')+held.map(({x,why,act})=>'<li class="fx-row f07-held" data-id="'+esc(x.id)+'"><div class="grow"><span class="title">'+esc(short(x.course))+' '+esc(fromGrade(x))+' '+badge(x.label)+'</span><span class="fx-note">'+esc(why)+'</span></div>'+(act?doButton(act[0],act[1],x.id,{small:true,attrs:{'aria-label':act[0]+' for '+short(x.course)}}):'')+'</li>').join('')+'</ul>'+
  (options.length?'<label class="f07-check"><input type="checkbox" data-retakesOn'+(marksState.planWithRetakes!==false?' checked':'')+'><span>Count planned retakes in the plan</span></label>':'')+'</details>'
}
function savedValue(m,plan){
 const rows=m.all.map(x=>({credits:x.credits,grade:plan.grades?.[x.id]||x.grade,label:'Est.'}))
 return R.gpa(rows,m.r)
}
function savedHtml(m){
 const list=marksState.scenarios||[]
 if(!list.length)return''
 return'<details data-key="saved"'+(opened.has('saved')?' open':'')+'><summary>Saved plans <span class="fx-note">'+list.length+'</span></summary><ul class="fx-list">'+list.map(p=>{
  const ids=Object.keys(p.grades||{}),gone=ids.filter(id=>!locate(id)),diff=ids.map(id=>m.all.find(y=>y.id===id)).filter(x=>x&&x.grade!==p.grades[x.id])
  // A course with a grade needs a retake to reach the plan. One without a grade is still open.
  const part=(list,label)=>list.length?plural(list.length,label)+' ('+list.map(x=>short(x.course)+' '+p.grades[x.id]).join(', ')+')':''
  const text=[part(diff.filter(x=>x.grade),'retake'),part(diff.filter(x=>!x.grade),'open course')].filter(Boolean).join(', ')
  const names=gone.map(id=>p.names?.[id]).filter(Boolean)
  return'<li class="fx-row" data-id="'+esc(p.id)+'"><div class="grow"><button type="button" class="f07-link title" data-edit="markplan:'+esc(p.id)+':name">'+esc(p.name)+'</button><span class="fx-note">'+badge('Est.')+' CGPA '+savedValue(m,p).display+(text?' with '+esc(text):', the same as your grades now')+(gone.length?'. '+(names.length?esc(names.join(', ')):plural(gone.length,'course'))+' was deleted':'')+'</span></div><div class="fx-actions">'+doButton('Use as aims','plan:use',p.id,{small:true})+doButton('Delete','plan:remove',p.id,{small:true,kind:'quiet',attrs:{'aria-label':'Delete '+p.name}})+'</div></li>'
 }).join('')+'</ul><p class="fx-note">Use as aims copies a plan into the aims and planned retakes above. A saved plan never changes actual grades.</p></details>'
}

// ---------- Ledger ----------

// A maximum the student never typed is the weight standing in for it, so it reads as assumed before and after entry.
const maxGuess=paper=>!(num(paper.total)>0)||!!paper.totalAssumed
const maxSuffix=(paper,max)=>!max?'':maxGuess(paper)?'<span class="f07-max guess" title="Assumed from the weight. If the paper is out of another number, type it like 15/40">/'+fmt(max)+'</span>':'<span class="f07-max">/'+fmt(max)+'</span>'
const scoreLabel=(text,paper,max)=>text+(max&&maxGuess(paper)?', out of '+fmt(max)+' assumed':'')
const scoreField=(key,paper,label,places)=>'<span class="f07-score"><input class="fx-input" data-score="'+esc(key)+'" inputmode="decimal" autocomplete="off" aria-label="'+esc(label)+'" placeholder="–" value="'+esc(errors[key]?.text??(R.entered(paper)?fmt(num(paper.scored)):paper.scored??''))+'"'+(errors[key]?' aria-invalid="true" aria-describedby="why-'+esc(key)+'"':'')+'>'+places+'</span>'+(errors[key]?'<small class="st-error" role="alert" id="why-'+esc(key)+'">'+esc(errors[key].why)+'</small>':'')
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
  (shown.scored!=null&&shown.scored!==''&&!R.entered(shown)&&!errors['comp:'+c.id]?'<span class="fx-warn">Not counted, because it is not from 0 to '+fmt(max||0)+'</span>':'')+
  (a?(num(marksState.attendanceTable?.length)?'<span>'+fmt(a.percent)+'% attended</span>':'<button type="button" class="f07-mini" data-do="table" aria-label="'+fmt(a.percent)+'% attended. Set your attendance marks table">'+fmt(a.percent)+'% attended · Set table</button>'):'')+
  (exam?'<span class="f07-exam"><button type="button" class="f07-mini" data-open="exam:'+esc(exam.id)+'">'+esc(ui.date(exam.date))+'</button><button type="button" class="f07-mini" data-unlink="'+esc(S.links.for('component',c.id,LINK).find(l=>same(l.other.id,exam.id))?.id)+'" aria-label="Unlink the '+esc(c.label)+' exam">Unlink</button></span>':'')+'</div></div>'
}
function chipsHtml(x){
 if(x.res.issues.some(i=>i.code!=='cutoffs-invalid'))return''
 return ROLE_ORDER.map(paper=>{
  const list=R.TARGETS.map(g=>({g,...(needsOf(x,g).find(n=>n.paper===paper)||{status:'none'})})).filter(n=>n.status!=='none')
  if(!list.length)return''
  const done=list.filter(n=>n.status==='secured').at(-1),need=list.filter(n=>n.status==='needed'),out=list.filter(n=>!['secured','needed'].includes(n.status))
  const chip=(n,label,sub)=>'<button type="button" class="fx-chip tall f07-chip'+(x.course.goal===n.g&&x.course.pinnedGoal?' on':'')+'" data-do="chip:'+paper+':'+esc(n.g)+'" data-id="'+esc(x.id)+'"><b>'+label+'</b><small>'+esc(sub)+'</small></button>'
  return'<div class="f07-chips" role="group" aria-label="'+paperName(paper)+' marks needed for '+esc(short(x.course))+'"><span class="f07-paper">'+paperName(paper)+'</span>'+
   (done?chip(done,gradeName(done.g)+' secured','already met'):'')+need.map(n=>chip(n,gradeName(n.g)+' '+needMarks(n),n.binding==='cutoff'?'total '+fmt(n.floor):ruleText(n))).join('')+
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
  if(i.code==='weights-not-100')return row((i.blank?'Type '+(i.blank===1?'the blank weight':'the '+i.blank+' blank weights')+'. ':'')+'Weights add to '+fmt(i.total)+' of 100. '+WEIGHT,(i.blank?'':pick('Fix','weights'))+(copyFrom(c).length?pick('Copy weights from','copy'):''))
  return row('Grade bands are out of order at '+i.grades.join(' and ')+', so estimates are paused.',pick('Fix bands','bands'))
 }).join('')
}
const copyFrom=c=>everyCourse().filter(x=>x.course!==c&&!R.courseIssues(x.course,cuts()).some(i=>i.code!=='cutoffs-invalid')&&(!R.courseType(c)||R.courseType(x.course)===R.courseType(c)))
const checksHtml=e=>'<ul class="f07-checks">'+e.checks.map(k=>'<li class="'+(k.ok===false?'no':'yes')+'">'+K.icon(k.ok===false?'x':'check')+'<span>'+esc(k.ok===false?R.checkText(k):R.passText(k))+'</span></li>').join('')+(e.retake&&rules().retake30==='waive'?'<li class="yes">'+K.icon('check')+'<span>The 30% rule is not applied to this retake, by your choice</span></li>':'')+'</ul>'
// The sitting that counts explains itself: every rule, the route that met it and its value.
function verdictHtml(x){
 const{res,course:c}=x,stuck=failText(x),parts=[]
 const e=!res.from?null:res.from==='first'?res.first:{...res.attempts.find(a=>a.id===res.from),retake:true}
 if(c.grade&&res.estimate!==c.grade){
  if(!res.estimate)parts.push('You entered '+c.grade+'. It counts in the TGPA in place of an estimate'+(x.open?'':', so this course is not in the plan'))
  else if(ZERO.includes(c.grade)&&!ZERO.includes(res.estimate)&&res.from!=='first')parts.push('Est. '+res.estimate+' after '+(e.kind||'retake')+'. Enter the published grade to count it')
  else parts.push('Marks suggest '+res.estimate+', and your actual '+c.grade+' counts instead')
 }
 if(stuck&&x.open)parts.push('Will be E. '+stuck)
 if(num(c.credits)===null)parts.push('Credits are missing, so it is left out of TGPA')
 return parts.length||e?'<div class="f07-verdict">'+(parts.length?'<p class="fx-note">'+esc(parts.join('. '))+'</p>':'')+(e?checksHtml(e):'')+'</div>':''
}
// What is already earned, what can still change, and the most this course can reach.
function bankHtml(x){
 if(!x.open||x.res.issues.some(i=>i.code!=='cutoffs-invalid'))return''
 const e=x.attempt?x.res.attempts.find(a=>a.id===x.attempt.id):x.res.first,top=R.bounds(x.course,x.attempt,cuts(),marksState.rules).high
 return'<p class="fx-note f07-bank">'+(x.attempt?'With this retake: ':'')+'Banked <b>'+fmt(e.total)+'</b> of 100, still open <b>'+fmt(e.best-e.total)+'</b>, highest possible <b>'+fmt(e.best)+'</b>'+(x.res.issues.length?'':' ('+esc(top)+')')+'</p>'
}
// The stages of a failed course, and what can be done from this one.
function stageHtml(x){
 const{st,course:c}=x,name=short(c)
 if(!st.fail)return''
 const steps=[['E','reappear'],['F','attempts used up'],['G','backlog']]
 const say=st.stage==='I'?'Incomplete until the missing result is in.':st.stage==='G'?'A backlog, as you entered it.':st.stage==='F'?'It becomes G when LPU moves it to the backlog. The app never does that by itself, so enter G when your portal shows it.':'It stays E while attempts are left, turns F after the last failed one, and becomes G when you enter the backlog.'
 return'<div class="f07-stage">'+(st.stage==='I'?'':'<ol class="f07-steps" aria-label="Stages of a failed course">'+steps.map(([g,t])=>'<li'+(g===st.stage?' aria-current="step"':'')+'><b>'+g+'</b> '+t+'</li>').join('')+'</ol>')+
  '<p><b>'+esc(st.text)+'</b>'+(x.attempt&&x.res.attempts.find(a=>a.id===x.attempt.id).kind==='reappear'?', 1 waiting for marks':'')+'</p><p class="fx-note">'+say+(st.left?'':' All '+plural(st.allowed,'reappear attempt')+' are used, so another one is not added. If LPU allows more, change the limit.')+'</p>'+
  (st.left&&st.stage!=='F'?'':'<div class="fx-actions">'+(st.stage==='F'?doButton('Enter G','grade:G',c.id,{small:true,attrs:{'aria-label':'Enter G, backlog, for '+name}}):'')+(st.left?'':doButton('Change limit','limit',c.id,{small:true,kind:'quiet',attrs:{'aria-label':'Change the attempt limit for '+name}}))+'</div>')+'</div>'
}
// The weight a retake paper carries, and where it comes from.
function carriesText(c,p){
 const own=role=>c.components.filter(y=>R.roleIn(y)===role).reduce((n,y)=>n+(num(y.weight)||0),0),extra=p.weight-own(p.role)
 return R.entered(p)?R.pc(R.share(p))+' of '+fmt(p.weight)+' = '+R.floor2(R.share(p)*p.weight):'Carries '+fmt(p.weight)+(extra>.005?', '+fmt(own(p.role))+' + '+fmt(extra)+' from the MTE':'')
}
function attemptsHtml(x){
 const c=x.course,list=c.attempts||[],counts=x.res.from
 if(!list.length)return''
 const names=tryNames(x.res),failed=e=>e.status!=='fail'?'':(e.checks.some(k=>k.id==='total-40'&&k.ok===false)?', needs 40':'')+e.checks.filter(k=>k.id!=='total-40'&&k.ok===false).map(k=>'. '+R.checkText(k)).join('')
 const row=(id,title,e,fields,tail)=>'<li class="f07-attempt" '+(id==='first'?'':'data-ref="attempt:'+esc(id)+'"')+'><div class="f07-atname"><b>'+title+'</b>'+(counts===id?K.badge('Counts','good'):'')+'<span class="fx-note">'+(e.grade?'≈ '+esc(e.grade)+', total '+R.floor2(e.total)+esc(failed(e)):'Pending')+'</span></div>'+fields+tail+'</li>'
 return'<ol class="f07-attempts">'+row('first','First sitting',x.res.first,'','')+list.map(a=>{
  const e=x.res.attempts.find(y=>y.id===a.id),title=names[a.id],exam=linkedExam('attempt',a.id)
  const parts=R.sitting(c,a,marksState.rules).filter(p=>p.retake),split=parts.length>1&&c.components.some(p=>R.roleIn(p)==='mte'&&num(p.weight)>0)
  return row(a.id,title,e,'<div class="f07-papers">'+parts.map(p=>'<div class="f07-part"><span class="f07-partname">'+paperName(p.role)+'</span>'+scoreField('att:'+a.id+':'+p.role,p,scoreLabel(short(c)+' '+title+' '+paperName(p.role)+' score',p,R.maxOf(p)),maxSuffix(p,R.maxOf(p)))+
    '<small class="f07-carries">'+carriesText(c,p)+'</small>'+
    (R.entered(p)&&p.totalAssumed?'<small class="fx-warn">Max assumed. Type it like 40/100</small>':'')+(parts.length>1&&!R.entered(p)&&firstPaper(c,p.role)?'<button type="button" class="f07-mini" data-do="samePaper:'+p.role+'" data-id="'+esc(a.id)+'">Same as first sitting</button>':'')+'</div>').join('')+
    (split?'<p class="fx-note f07-split">'+(rules().practicalRetakeMte==='spread'?'The MTE weight is shared by both papers. ':'The MTE weight moves to the ETE. ')+esc(standingOf('practicalRetakeMte'))+'</p>':'')+
    (e.kind!==e.fits?'<p class="fx-note f07-split">'+(e.fits==='improvement'?'The course had passed before this attempt, so it may be an improvement.':'The course had not passed before this attempt, so it may be a reappear.')+' <button type="button" class="f07-mini" data-do="kindTo:'+e.fits+'" data-id="'+esc(a.id)+'">Make it '+(e.fits==='improvement'?'an improvement':'a reappear')+'</button></p>':'')+'</div>',
   '<div class="fx-actions">'+(exam?'<button type="button" class="f07-mini" data-open="exam:'+esc(exam.id)+'">'+esc(ui.date(exam.date))+'</button>':'')+doButton('Kind','kind',a.id,{small:true,kind:'quiet',attrs:{'aria-label':'Change the kind of '+title+' for '+short(c)}})+doButton('Delete','dropAttempt',a.id,{small:true,kind:'quiet',attrs:{'aria-label':'Delete '+title+' for '+short(c)}})+'</div>')
 }).join('')+'</ol>'+(x.st.fail?'':'<p class="fx-note">'+x.st.used+' of '+plural(x.st.allowed,'reappear attempt')+' used. Improvement attempts are not counted.</p>')
}
const firstPaper=(c,role)=>{if(c.firstAttempt==='not-stored')return null;const p=c.components.find(y=>R.roleIn(y)===role);return p&&R.entered(p)?p:null}
function gradeHtml(x){
 const c=x.course,name=short(c),est=x.res.estimate
 return'<div class="f07-grade">'+(x.label==='Pending'?'':badge(x.label))+'<select class="fx-input" data-grade="'+esc(c.id)+'" aria-label="Grade for '+esc(name)+'"><option value="">'+(est?'≈ '+esc(est):'Pending')+'</option><optgroup label="Actual grade">'+GRADES.map(g=>'<option value="'+esc(g)+'"'+(c.grade===g?' selected':'')+'>'+esc(g)+'</option>').join('')+'</optgroup></select></div>'
}
function courseHtml(x){
 const c=x.course,fixing=x.res.issues.some(i=>i.code==='weights-not-100'),name=short(c),long=longName(c)
 const{fail,kind}=x.st,was=c.unlinkedFrom&&S.subjects.get(c.unlinkedFrom)
 return'<article class="f07-course" data-ref="mark:'+esc(c.id)+'" data-id="'+esc(c.id)+'" tabindex="-1" aria-label="'+esc(name)+'"><header><button type="button" class="f07-grip" data-handle aria-label="Move '+esc(name)+'. Alt and arrow keys also move it">⠿</button><div class="f07-name">'+dot(c)+'<button type="button" class="f07-link" data-edit="mark:'+esc(c.id)+':name" title="Rename">'+esc(name)+(long?' <span>'+esc(long)+'</span>':'')+'</button></div>'+
  '<div class="f07-credits"><button type="button" class="f07-mini'+(num(c.credits)===null?' warn':'')+'" data-edit="mark:'+esc(c.id)+':credits" aria-label="Credits for '+esc(name)+'">'+(num(c.credits)===null?'Add credits':plural(num(c.credits),'credit'))+'</button></div>'+gradeHtml(x)+
  K.button('More',{small:true,kind:'quiet',attrs:{'data-more':'mark:'+c.id,'aria-label':'More for '+name}})+'</header>'+
  issueHtml(x)+(was?'<div class="f07-issue"><p>'+esc(name)+' is no longer linked to the subject '+esc(was.code)+', so its exams, attendance and tasks do not match this course.</p><div class="fx-actions">'+doButton('Keep the link','relink',c.id,{small:true})+(S.subjects.problem(code(c.name),was.id)?'':doButton('Rename '+was.code+' everywhere','renameSubject',c.id,{small:true,kind:'quiet'}))+doButton('Leave it unlinked','unlinked',c.id,{small:true,kind:'quiet'})+'</div></div>':'')+(c.attemptsReview?'<div class="f07-issue"><p>'+esc(name)+' had '+plural(c.attemptsBefore,'attempt')+' recorded before. Is that right?</p><div class="fx-actions">'+doButton('Confirm','before:yes',c.id,{small:true})+doButton('Change','details',c.id,{small:true})+'</div></div>':'')+
  (c.components.length?'<div class="f07-parts">'+c.components.map(p=>partHtml(x,p,fixing)).join('')+'</div>':'')+
  bankHtml(x)+verdictHtml(x)+stageHtml(x)+(x.open?chipsHtml(x):'')+attemptsHtml(x)+
  (!x.attempt&&kind&&c.components.some(p=>ROLE_ORDER.includes(R.roleIn(p)))?'<div class="fx-actions">'+doButton(kind==='reappear'?'Add reappear attempt':'Add improvement attempt','attempt',c.id,{small:true,kind:'quiet flush',iconName:'plus'})+(fail&&S.replaced.has('F05')?doButton('Add reappear exam','reexam',c.id,{small:true,kind:'quiet'}):'')+'</div>':'')+'</article>'
}
// Courses of one subject inside one term, which a subject merge can leave behind.
function twinsOf(rows){
 const groups=new Map()
 for(const x of rows){const key=subjectOf(x.course)?.id||'code:'+code(x.course.name).toLowerCase();groups.set(key,[...(groups.get(key)||[]),x])}
 return[...groups.values()].filter(list=>list.length>1&&!S.links.dismissed(twinKey(list)))
}
const twinKey=list=>'marks-twin:'+list.map(x=>x.id).sort().join('+')
function twinHtml(list){
 const names=list.map((x,i)=>{const n=longName(x.course)||short(x.course);return list.filter(y=>(longName(y.course)||short(y.course))===n).length>1?n+' '+(i+1):n}),what=short(list[0].course)
 return'<div class="f07-issue f07-twin" data-twin="'+esc(twinKey(list))+'"><p>'+esc(list[0].term.name)+' has '+list.length+' '+esc(what)+' courses: '+esc(listed(names.map((n,i)=>n+' ('+(list[i].grade?fromGrade(list[i]):'pending')+')')))+'. Each one counts in the TGPA with its own credits.</p><div class="fx-actions">'+
  list.map((x,i)=>doButton('Open '+names[i],'goto',x.id,{small:true})+doButton('Delete '+names[i],'drop',x.id,{small:true,kind:'quiet'})).join('')+doButton('Keep all','keepTwins',twinKey(list),{small:true,kind:'quiet'})+'</div></div>'
}
function termHtml(m,t){
 const rows=m.all.filter(x=>x.term===t),g=R.gpa(rows,m.r),current=t===m.term,open=current?!opened.has('shut-'+t.id):opened.has('term-'+t.id),d=drafts[t.id]||{}
 const wrong=field=>d.error&&d.field===field?' aria-invalid="true" aria-describedby="f07-add-why-'+esc(t.id)+'"':''
 const missing=S.subjects.list().filter(s=>!m.all.some(x=>[x.course.subjectId,x.course.unlinkedFrom,subjectOf(x.course)?.id].includes(s.id))&&!S.links.dismissed('marks-subject:'+s.id))
 return'<details class="f07-term" data-ref="term:'+esc(t.id)+'" data-term="'+esc(t.id)+'"'+(open?' open':'')+'><summary><span class="f07-termname">'+esc(t.name)+'</span><span class="fx-note">'+(rows.length?'TGPA '+g.display+' · '+esc(g.label)+' · '+esc(credited(g)):'No courses yet')+'</span></summary>'+
  '<div class="f07-termbar">'+K.button('Rename term',{small:true,kind:'quiet flush',attrs:{'data-edit':'term:'+t.id+':name'}})+K.button('More',{small:true,kind:'quiet',attrs:{'data-more':'term:'+t.id,'aria-label':'More for '+t.name}})+'</div>'+
  twinsOf(rows).map(twinHtml).join('')+
  '<div class="f07-courses" data-list="'+esc(t.id)+'">'+rows.map(courseHtml).join('')+'</div>'+
  '<form class="f07-add" data-add="'+esc(t.id)+'"><input class="fx-input" name="name" autocomplete="off" maxlength="120" aria-label="New course name" placeholder="CSE205: Data Structures" value="'+esc(d.name||'')+'"'+wrong('name')+'><input class="fx-input" name="credits" inputmode="decimal" autocomplete="off" aria-label="Credits" placeholder="Credits" value="'+esc(d.credits??'')+'"'+wrong('credits')+'>'+typeSelect(d.type||'theory','Course type')+'<button class="fx-btn" type="submit"><span>Add course</span></button><small class="st-error" role="alert" id="f07-add-why-'+esc(t.id)+'">'+esc(d.error||'')+'</small></form>'+
  (current&&missing.length?'<div class="f07-quick"><span class="fx-note">From your subjects</span>'+missing.map(s=>doButton(s.code,'quick',s.id,{small:true,kind:'quiet',iconName:'plus'})).join('')+'</div>':'')+'</details>'
}
function ledgerHtml(m){
 const r=m.r,name=(k,v)=>RULES.find(x=>x[0]===k)[2].find(o=>same(o[0],v))[1].toLowerCase(),changed=RULES.map(x=>x[0]).filter(k=>settled(k)&&own(k)).map(k=>SHORT[k])
 return'<details class="f07-ledger" data-ledger'+(opened.has('ledger')?' open':'')+'><summary><h3>Ledger</h3><span class="fx-note">'+plural(m.all.length,'course')+' in '+plural(marksState.semesters.length,'term')+'</span></summary>'+
  [...marksState.semesters].reverse().map(t=>termHtml(m,t)).join('')+
  '<p class="fx-note f07-rulesline">Estimates use ETE + MTE '+METHOD[r.combinedMethod]+', '+(r.boundary==='exact'?'exact totals':'rounded totals')+', '+(r.retake30==='apply'?'the 30% rule on retakes':'no 30% rule on retakes')+', F after '+plural(r.attemptsAllowed,'attempt')+', and GPA '+name('gpaDisplay',r.gpaDisplay)+'. '+(changed.length?'Your choice: '+esc(listed(changed))+'. The rest is confirmed.':'Confirmed.')+(m.all.some(x=>R.courseType(x.course)==='theory_practical')?' On a practical retake the MTE weight is '+(r.practicalRetakeMte==='spread'?'shared by both papers':'moved to the ETE')+'. '+standingOf('practicalRetakeMte')+'.':'')+' <button type="button" class="f07-mini" data-do="rules">Change</button></p></details>'
}

// ---------- Rules and bands ----------

function bandsHtml(){
 const c=cuts(),bad=R.cutoffProblems(c),cal=R.calibrate(everyCourse().map(x=>x.course),c,marksState.rules)
 return'<div class="f07-bandwrap"><table class="f07-bands"><caption class="fx-note">LPU grades are relative, so these bands only drive estimates.</caption><thead><tr><th scope="col">Grade</th><th scope="col">Starts at</th><th scope="col">LPU</th><th scope="col">Your results suggest</th></tr></thead><tbody>'+['O','A+','A','B+','B','C'].map(g=>{
  const b=cal.brackets[g],err=errors['cut:'+g],why=err?.why||(bad.includes(g)?'Out of order with the band beside it':'')
  return'<tr'+(bad.includes(g)?' class="bad"':'')+'><th scope="row">'+esc(g)+'</th><td><input class="fx-input" data-cut="'+esc(g)+'" inputmode="decimal" autocomplete="off" aria-label="'+esc(g)+' starts at" value="'+esc(err?.text??c[g]??'')+'"'+(why?' aria-invalid="true" aria-describedby="f07-cut-why-'+esc(g)+'"':'')+'>'+(why?'<small class="st-error"'+(err?' role="alert"':'')+' id="f07-cut-why-'+esc(g)+'">'+esc(why)+'</small>':'')+'</td><td>'+(num(c[g])===R.BANDS[g]?'<span class="f07-fig">'+R.BANDS[g]+'</span>':doButton('Use '+R.BANDS[g],'lpu',g,{small:true}))+'</td><td>'+(b.estimate===null?'<span class="fx-note">—</span>':'<span class="f07-fig">'+(b.lo!==null&&b.lo<b.hi?fmt(b.lo)+' to '+fmt(b.hi):'at most '+fmt(b.hi))+'</span> '+(num(c[g])===b.estimate?'':doButton('Use '+fmt(b.estimate),'band:'+g,String(b.estimate),{small:true,kind:'quiet'})))+'</td></tr>'
 }).join('')+'<tr><th scope="row">D</th><td><span class="f07-fig">40</span></td><td><span class="f07-fig">40</span></td><td><span class="fx-note">Fixed by the pass rule</span></td></tr></tbody></table></div>'+
 '<div class="fx-actions">'+(R.TARGETS.some(g=>g!=='D'&&num(c[g])!==R.BANDS[g])?doButton('Use all LPU bands','lpuAll',null,{small:true}):'')+'</div>'
}
const importDay=e=>ui.date(localDate(new Date(e.at)),{day:'numeric',month:'short',year:'numeric'})
function rulesHtml(){
 const r=rules(),log=marksState.importLog||[]
 return'<details class="fx-panel f07-rules" data-rules'+(opened.has('rules')?' open':'')+'><summary><h3>Rules and grade bands</h3></summary><div class="f07-ruleslist">'+
  RULES.map(([k,label,options])=>'<label class="f07-rule"><span>'+esc(label)+'<small'+(settled(k)&&!own(k)?' class="ok"':'')+'>'+esc(standingOf(k))+'</small></span><select class="fx-input" data-rule="'+k+'">'+options.map(([v,l])=>'<option value="'+v+'"'+(same(v,r[k])?' selected':'')+'>'+l+'</option>').join('')+'</select></label>').join('')+
  '<label class="f07-rule"><span>Suggest retakes for grades below<small>Your choice</small></span><select class="fx-input" data-threshold>'+[4,5,6,7,8,9,10].map(n=>'<option value="'+n+'"'+(num(marksState.improveThreshold)===n?' selected':'')+'>'+n+' points</option>').join('')+'</select></label></div>'+
  '<h3 class="f07-sub">Grade bands</h3>'+bandsHtml()+
  '<h3 class="f07-sub">Attendance marks</h3><div class="f07-goalrow"><p class="fx-note">'+(marksState.attendanceTable?.length?'Your table has '+plural(marksState.attendanceTable.length,'row')+'.':'Type how attendance turns into marks, and the app will suggest them.')+'</p>'+doButton(marksState.attendanceTable?.length?'Edit table':'Set your marks table','table',null,{small:true})+'</div>'+
  (marksState.migration?.seen?'<div class="f07-goalrow"><p class="fx-note">The grade rules were updated on this copy of your marks.</p>'+doButton('See what changed','unsee',null,{small:true})+'</div>':'')+
  (log.length?'<h3 class="f07-sub">Portal imports</h3><ul class="fx-list">'+[...log].reverse().map(e=>'<li class="fx-row f07-import" data-id="'+esc(e.id)+'"><div class="grow"><span class="title">'+esc(importDay(e))+'</span><span class="fx-note">'+esc(e.names?.length?e.names.join(', '):plural(e.courses,'course'))+', '+plural(e.fields,'change')+(e.restoredAt?'. Restored '+esc(importDay({at:e.restoredAt})):'')+'</span></div>'+(!e.restoredAt&&(e.previous?.length||e.added?.length)?doButton('Restore','restore',e.id,{small:true,attrs:{'aria-label':'Restore the marks from before the import of '+importDay(e)}}):'')+'</li>').join('')+'</ul>':'')+'</details>'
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

const{readScore}=R
const FULL='Not saved, no storage left'
const reject=(key,text,why)=>{errors[key]={text,why};draw();return false}
// The line says what a new score did to the need of the same course.
function withNews(id,text,run){
 const look=()=>{const m=model(),x=m.all.find(y=>y.id===String(id));return{m,x,aim:m.plan.aims[id]}}
 const a=look(),blankKinds=x=>Object.fromEntries((x?.res.attempts||[]).filter(t=>R.isBlankTry(x.course.attempts.find(y=>y.id===t.id))).map(t=>[t.id,t.kind])),kinds=blankKinds(a.x),target=a.aim||'D',before=a.x?needsOf(a.x,target):[]
 const out=run()
 if(!out?.ok)return out
 const b=look(),after=b.x?needsOf(b.x,target):[],n=after[0],was=before.find(p=>p.paper===n?.paper)
 moved=[]
 const say=n&&was?(n.status==='needed'&&was.status==='needed'?n.marks===was.marks?paperName(n.paper)+' need stays at '+needMarks(n):paperName(n.paper)+' need '+(n.marks<was.marks?'falls':'rises')+' from '+fmt(was.marks)+' to '+fmt(n.marks):paperName(n.paper)+' for '+gradeName(target)+' is '+(n.status==='needed'?'now '+needMarks(n):needMarks(n))):b.x?.grade?(b.x.label==='Actual'?'Actual ':'Est. ')+b.x.grade:''
 const turned=Object.entries(blankKinds(b.x)).find(([id,kind])=>kinds[id]&&kinds[id]!==kind)
 news=text+(turned?'. The blank attempt is now '+(turned[1]==='reappear'?'a reappear':'an improvement'):'')+(say?'. '+say:'')
 draw()
 return out
}
// The first mark of an attempt settles the kind it had while it was blank.
const fixKind=(c,id)=>{const a=c.attempts.find(y=>same(y.id,id));a.kind=resultOf(c).attempts.find(t=>t.id===a.id).kind}
const clearEnds=c=>{for(const p of c.components)if(ROLE_ORDER.includes(R.roleIn(p))){Object.assign(p,{scored:null,total:null});delete p.totalAssumed}}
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
 const out=withNews(hit.course.id,short(hit.course)+' '+name+' '+fmt(v.scored)+'/'+fmt(total),()=>edit(hit.course.id,name+' '+fmt(v.scored)+'/'+fmt(total),c=>{
  if(hidden){
   // Typing a first-sitting mark stores that sitting again beside the retake.
   clearEnds(c);delete c.firstAttempt;c.reappearMode=false
  }
  if(kind==='att')fixKind(c,id)
  const at=kind==='comp'?paper:c.attempts.find(a=>same(a.id,id)).papers[role]??={}
  Object.assign(at,{scored:v.scored,total});delete at.source
  if(assumed)at.totalAssumed=true;else delete at.totalAssumed
 },{also:()=>returnTo(key)}))
 return out?.problem?reject(key,text,FULL):true
}
function saveWeight(id,text){
 const hit=locatePart(id),v=text.trim()===''?null:Number(text)
 if(!hit)return false
 if(v!==null&&!(v>=0&&v<=100)){showToast('Use a weight from 0 to 100','warning');return false}
 return num(hit.part.weight)===v||!edit(hit.course.id,hit.part.label+' weight '+(v??'blank'),()=>{hit.part.weight=v},{toast:false})?.problem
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
 return change(g+' starts at '+fmt(v),s=>{s.cutoffs=next;s.cutoffsSource='custom'}).problem?reject(key,String(value),FULL):true
}
const useBands=(label,cutoffs,source)=>{for(const k of Object.keys(errors))if(k.startsWith('cut:'))delete errors[k];change(label,s=>{s.cutoffs={...cutoffs};s.cutoffsSource=source;delete s.cutoffsReview})}

const moveNext=(input,selector)=>{const list=[...host.querySelectorAll(selector)],next=list[list.indexOf(input)+1];if(next instanceof HTMLInputElement&&next.offsetParent){next.focus();next.select()}}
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
  // The value goes back and the field keeps focus, ready to be typed over.
  if(d.score)delete errors[d.score]
  if(d.cut)delete errors['cut:'+d.cut]
  if(d.goalvalue!==undefined)delete errors.goal
  el.value=el.defaultValue;el.select();draw();return
 }
 if(e.key!=='Enter')return
 e.preventDefault()
 if(d.score!==undefined){if(saveScore(d.score,el.value))moveNext(el,'[data-score]')}
 else if(d.weight!==undefined){if(saveWeight(d.weight,el.value))moveNext(el,'[data-weight]')}
 else if(d.cut!==undefined)saveBand(d.cut,el.value)
 else saveGoal(el.value)
})
const goalProblem=v=>v===null||v>0&&v<=10?'':'Use a goal above 0, up to 10'
function saveGoal(text){
 const v=text.trim()===''?null:Number(text),why=goalProblem(v)
 if(why)return reject('goal',text,why)
 delete errors.goal
 const kind=goalKind(),now=num(kind==='cgpa'?marksState.targetCGPA:model().term?.targetSGPA)
 if(now===v)draw();else if(setGoal(kind,v)?.problem)return reject('goal',text,FULL)
 return true
}
K.on(host,'change','[data-goalvalue]',el=>saveGoal(el.value))
function setGoal(kind,v){
 const m=model()
 if(!m.term)return
 if(goalProblem(v)){showToast(goalProblem(v),'warning');return}
 delete errors.goal
 moved=[];news=''
 return change((kind==='cgpa'?'CGPA':'TGPA')+' goal '+(v===null?'cleared':fmt(v)),s=>{s.goalKind=kind;if(kind==='cgpa')s.targetCGPA=v;else m.term.targetSGPA=v})
}
K.on(host,'click','[data-goal]',el=>{delete errors.goal;if(el.dataset.goal!==goalKind())change('Goal is now '+el.dataset.goal.toUpperCase(),s=>{s.goalKind=el.dataset.goal},{toast:false})})
K.on(host,'change','[data-grade]',el=>setGrade(el.dataset.grade,el.value))
function setGrade(id,grade){
 const hit=locate(id)
 if(!hit||(hit.course.grade||'')===(grade||''))return
 moved=[];news=''
 const before=tgpaOf(hit.term),wasOpen=!!R.openAttempt(hit.course)||!resultOf(hit.course).counted
 edit(id,grade?'actual grade '+grade:'actual grade cleared',c=>{
  if(c.grade)c.gradeHistory=[...(c.gradeHistory||[]),{id:S.uid('gh-'),grade:c.grade,at:Date.now()}]
  c.grade=grade||''
  const after=tgpaOf(hit.term),name=short(c),open=!!R.openAttempt(c)||!resultOf(c).counted
  showToast(grade?name+' actual grade '+grade+'. It replaces the estimate. '+hit.term.name+' TGPA '+(after===before?'stays '+after:before+' to '+after)+(wasOpen&&!open?', and the plan for '+name+' ends':'')
   :name+' actual grade cleared. '+(open?'It is back in the plan':'It follows its marks again')+'. '+hit.term.name+' TGPA '+(after===before?'stays '+after:before+' to '+after),'success')
 })
}
const tgpaOf=t=>R.gpa(gradeRows(t.subjects),rules()).display
K.on(host,'change','[data-rule]',el=>{const k=el.dataset.rule,v=k==='attemptsAllowed'?+el.value:el.value;change(RULES.find(x=>x[0]===k)[1]+': '+RULES.find(x=>x[0]===k)[2].find(o=>same(o[0],v))[1].toLowerCase(),s=>{s.rules={...rules(),[k]:v}})})
K.on(host,'change','[data-threshold]',el=>change('Retakes suggested below '+el.value+' points',s=>{s.improveThreshold=+el.value}))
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
  if(bad){const i=bad.querySelector('[name=credits]');
   for(const x of form.querySelectorAll('[name=credits]')){x.removeAttribute('aria-invalid');x.removeAttribute('aria-describedby')}
   i.setAttribute('aria-invalid','true');i.setAttribute('aria-describedby','f07-start-why');form.querySelector('#f07-start-why').textContent='Use credits from 0 to 40, or leave them blank';i.focus();return
  }
  const term=newTerm(get('term')||'Term 1')
  term.subjects=picked.map(p=>newCourse({name:p.s.code+(p.s.name?': '+p.s.name:''),credits:p.credits,type:p.type,subjectId:p.s.id}))
  const typed=[...form.elements].map((/** @type {any} */i)=>i.type==='checkbox'?i.checked:i.value)
  if(change(term.name+' started',s=>{s.semesters.push(term)}).problem){
   // The redraw after a refused save starts the form again, so the choices go back in.
   draw();setTimeout(()=>{const f=/** @type {any} */(host.querySelector('[data-start]'));if(f)[...f.elements].forEach((i,n)=>{if(i.type==='checkbox')i.checked=typed[n];else i.value=typed[n]});f?.elements.namedItem('term').focus()})
   return
  }
  opened.add('ledger')
  if(term.subjects.some(c=>c.components.some(p=>p.weight===null)))focusSoon('[data-weight]')
  return
 }
 if(form.dataset.add!==undefined){
  const id=form.dataset.add,t=termOf(id),name=get('name'),credits=get('credits'),type=get('type')
  const error=!name?'Type a course name':creditProblem(credits)||(t.subjects.some(c=>code(c.name).toLowerCase()===code(name).toLowerCase())?code(name)+' is already in '+t.name:'')
  if(error){const field=creditProblem(credits)&&name?'credits':'name';drafts[id]={name,credits,type,error,field};draw();focusSoon('[data-add="'+CSS.escape(id)+'"] [name='+field+']');return}
  const known=S.subjects.resolve(code(name)),own=known.subject&&!known.subject.reserved&&known.match!=='near'?known.subject:null
  const course=newCourse({name:own&&!name.includes(':')&&own.name?own.code+': '+own.name:name,credits:credits===''?own?.credits:credits,type,subjectId:own?.id})
  const done=change(short(course)+' added',()=>{t.subjects.push(course)})
  drafts[id]={name,credits,type}
  if(done.problem){focusSoon('[data-add="'+CSS.escape(id)+'"] [name=name]');return}
  delete drafts[id]
  const twin=everyCourse().find(x=>x.term!==t&&short(x.course).toLowerCase()===short(course).toLowerCase())
  if(twin)showToast(short(course)+' is also in '+twin.term.name+'. A retake belongs there, as an attempt.','info')
  // The next row starts empty, whatever the last draw kept.
  form.reset()
  setTimeout(()=>{const f=host.querySelector('[data-add="'+CSS.escape(id)+'"]');if(!f)return;for(const i of f.querySelectorAll('input'))i.value='';f.querySelector('[name=name]').focus()})
 }
})
const creditProblem=v=>v===''||Number(v)>=0&&Number(v)<=40?'':'Use credits from 0 to 40'
host.addEventListener('input',e=>{const f=e.target instanceof Element&&e.target.closest('[data-add]');if(f)drafts[f.dataset.add]={name:f.elements.name.value,credits:f.elements.credits.value,type:f.elements.type.value}})
// Saves while the form is still open, so a refused save keeps what was typed. Gives the values and the result, or null after Cancel.
async function saveForm(options,save){
 let done
 const v=await ui.form({...options,validate:v=>{done=save(v);return done?.problem?'Not saved. What you typed is still here.':''}})
 return v?{...v,done}:null
}
async function addTerm(){
 let t
 const v=await saveForm({title:'Add a term',action:'Add term',fields:[{name:'name',label:'Term name',value:nextTermName(),required:true,maxlength:60}]},v=>{t=newTerm(v.name);return change(t.name+' added',s=>{s.semesters.push(t)})})
 if(!v)return
 openTerm(t);focusSoon('[data-add="'+CSS.escape(t.id)+'"] [name=name]')
}
const plannerFields={name:{label:'Course name',required:true,maxlength:120,get:id=>locate(id)?.course.name,set:(id,v)=>{
 const c=locate(id).course,was=subjectOf(c)||c.unlinkedFrom&&S.subjects.get(c.unlinkedFrom),from=short(c)
 c.name=v
 const s=S.subjects.resolve(code(v)),fits=s.subject&&!s.subject.reserved&&s.match!=='near'
 delete c.unlinkedFrom
 if(fits)c.subjectId=s.id
 else{delete c.subjectId;if(was)c.unlinkedFrom=was.id}
 saveMarksState()
 showToast(from+' renamed to '+v+(!was||fits&&was.id===s.id?'':fits?'. It now follows '+s.subject.code+', not '+was.code:'. It is no longer linked to the subject '+was.code),'success')
}},
 credits:{label:'Credits',type:'number',min:0,max:40,step:.5,get:id=>locate(id)?.course.credits,set:(id,v)=>{locate(id).course.credits=v;saveMarksState()}}}
ui.editable('mark',plannerFields)
ui.editable('term',{name:{label:'Term name',required:true,maxlength:60,get:id=>termOf(id)?.name,set:(id,v)=>{termOf(id).name=v;saveMarksState()}}})
ui.editable('markplan',{name:{label:'Plan name',required:true,maxlength:60,get:id=>marksState.scenarios.find(p=>same(p.id,id))?.name,set:(id,v)=>{marksState.scenarios.find(p=>same(p.id,id)).name=v;saveMarksState()}}})
const setCourseField=(id,field,v)=>S.undo.run(plannerFields[field].label+' changed',()=>plannerFields[field].set(id,v))

function addAttempt(id){
 const x=model().all.find(y=>y.id===String(id))
 if(!x)return
 const kind=nextKind(x.course,'reappear'),name=short(x.course)
 if(!kind){showToast('All '+plural(x.st.allowed,'reappear attempt')+' of '+name+' are used, so no other one was added','warning',{label:'Change limit',fn:()=>limitForm(id)});return}
 const attempt=newTry(x.course,kind),u=edit(id,kind+' attempt added. The first sitting stays as it is.',c=>{c.attempts=[...(c.attempts||[]),attempt]})
 if(!u?.ok)return u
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
// Clears the links of papers that leave. The exams themselves stay.
const paperIds=c=>[...c.components.map(p=>p.id),...(c.attempts||[]).map(a=>a.id)]
function examsAt(ids){
 const at=new Set(ids.map(String)),hit=e=>['component','attempt'].includes(e.kind)&&at.has(String(e.id))
 return S.links.all().filter(l=>!l.off&&l.type===LINK&&(hit(l.from)||hit(l.to))).map(l=>({link:l,exam:S.record('exam',(l.from.kind==='exam'?l.from:l.to).id)}))
}
const unlinkExams=ids=>{for(const{link}of examsAt(ids))S.links.remove(link.id)}
const scoresOf=c=>[...c.components,...(c.attempts||[]).flatMap(a=>Object.values(a.papers))].filter(R.entered).length
const contents=list=>{
 const n=fn=>list.reduce((sum,c)=>sum+fn(c),0),scores=n(scoresOf),tries=n(c=>(c.attempts||[]).length),grades=list.filter(c=>c.grade).length
 return listed([scores&&plural(scores,'score'),tries&&plural(tries,'attempt'),grades&&plural(grades,'actual grade')].filter(Boolean))
}
const examsStay=ids=>{const names=[...new Set(examsAt(ids).filter(x=>x.exam).map(x=>S.records.exam.title(x.exam)))];return names.length?' '+(names.length>3?plural(names.length,'linked exam'):listed(names))+(names.length>1?' stay':' stays')+' in Exams, without a link to these marks.':''}
const limitForm=id=>{detailsForm(id);const field=document.querySelector('dialog[open] [name=limit]');if(field instanceof HTMLInputElement){field.focus();field.select()}}
async function detailsForm(id){
 const c=locate(id)?.course;if(!c)return
 await saveForm({title:short(c)+' planning details',fields:[
  {name:'difficulty',label:'Difficulty',type:'select',options:DIFFICULTY,value:c.difficulty,hint:'The plan raises easier, heavier courses first'},
  {name:'before',label:'Reappear attempts before this app',type:'number',min:0,max:20,value:c.attemptsBefore||0},
  {name:'limit',label:'Reappear attempts allowed',type:'number',min:1,max:10,value:R.limitOf(c,marksState.rules),hint:'For this course only. '+(own('attemptsAllowed')?'Your rule for the others is '+rules().attemptsAllowed+'.':'5 is the confirmed limit.')},
  {name:'locked',label:'Keep this grade and never suggest a retake',type:'checkbox',value:c.locked}]},v=>edit(id,'details saved',x=>{
  x.difficulty=+v.difficulty;x.locked=v.locked;x.attemptsBefore=+v.before||0;delete x.attemptsReview
  const limit=+v.limit
  if(limit&&limit!==R.limitOf(x,marksState.rules)){x.chancesTotal=limit;x.limitSet=true}
 }))
}
function partsSheet(id){
 const name=short(locate(id).course)
 ui.sheet({title:name+' components',kind:'wide',actions:[{label:'Done',primary:true}],onClose:()=>draw(),content(body){
  const paint=()=>{
   const c=locate(id)?.course;if(!c)return
   const total=c.components.reduce((n,p)=>n+(num(p.weight)||0),0)
   K.draw(body,'<div data-feature="F07x" class="f07-sheet"><div class="f07-goalrow"><label class="f07-inline"><span>Course type</span><select class="fx-input" data-type><option value="">Not set</option>'+Object.entries(TYPE_NAMES).map(([v,l])=>'<option value="'+v+'"'+(R.courseType(c)===v?' selected':'')+'>'+l+'</option>').join('')+'</select></label><p class="fx-note'+(Math.abs(total-100)>.01?' fx-warn':'')+'">Weights add to '+fmt(total)+' of 100</p></div><p class="fx-note">'+WEIGHT+' "Out of" is the most marks the paper itself has.</p>'+
    '<div class="f07-edits">'+c.components.map(p=>'<div class="f07-edit" data-id="'+esc(p.id)+'"><button type="button" class="f07-grip" data-handle aria-label="Move '+esc(p.label)+'. Alt and arrow keys also move it">⠿</button><input class="fx-input" data-f="label" maxlength="60" aria-label="Component name" value="'+esc(p.label)+'"><select class="fx-input" data-f="role" aria-label="Kind of '+esc(p.label)+'">'+(R.roleIn(p)?'':'<option value="" selected>Choose</option>')+ROLES.map(([v,l])=>'<option value="'+v+'"'+(R.roleIn(p)===v?' selected':'')+'>'+l+(R.roleIn(p)===v&&!p.role?', assumed':'')+'</option>').join('')+'</select><label class="f07-weight"><input class="fx-input" data-f="weight" inputmode="decimal" aria-label="'+esc(p.label)+' weight" value="'+esc(p.weight??'')+'"><span>%</span></label><label class="f07-weight"><span>out of</span><input class="fx-input" data-f="total" inputmode="decimal" aria-label="'+esc(p.label)+' maximum" value="'+esc(p.total??'')+'"></label>'+K.button('Delete',{small:true,kind:'quiet',attrs:{'data-f':'delete','aria-label':'Delete '+p.label}})+'</div>').join('')+'</div>'+
    '<div class="fx-actions">'+K.button('Add component',{small:true,iconName:'plus',attrs:{'data-f':'add'}})+(c.components.some(R.entered)?'':TYPES.map(([v,l])=>K.button(l+' set',{small:true,kind:'quiet',attrs:{'data-preset':v}})).join(''))+'</div></div>')
   ui.reorder(body.querySelector('.f07-edits'),{onMove:(pid,to)=>{edit(id,'components reordered',x=>{const i=x.components.findIndex(p=>same(p.id,pid)),[p]=x.components.splice(i,1);x.components.splice(to,0,p)});paint()}})
  }
  paint()
  K.on(body,'change','[data-type]',el=>{edit(id,'type changed',c=>{if(el.value)c.type=el.value;else delete c.type});paint()})
  K.on(body,'change','[data-f]',el=>{
   const pid=el.closest('[data-id]').dataset.id,f=el.dataset.f,raw=el.value.trim(),p=locatePart(pid)?.part;if(!p)return
   if(f==='label'?!raw:f!=='role'&&raw!==''&&(!(Number(raw)>=0)||f==='weight'&&+raw>100||f==='total'&&(+raw<=0||num(p.scored)!==null&&+raw<num(p.scored)))){showToast(f==='label'?'Type a component name':f==='weight'?'Use a weight from 0 to 100':'The maximum has to be at least the mark','warning');el.value=p[f]??'';return}
   if(edit(id,'component changed',()=>{if(f==='label'||f==='role'){if(raw)p[f]=raw}else p[f]=raw===''?null:+raw;if(f==='total')delete p.totalAssumed},{toast:false})?.problem)return
   paint()
  })
  K.on(body,'click','button[data-f=delete]',el=>{const pid=el.closest('[data-id]').dataset.id;dropPart(id,pid);paint()})
  K.on(body,'click','button[data-f=add]',()=>{const p=newPart('New component','ca',null);edit(id,'component added',c=>{c.components.push(p)});paint();const i=body.querySelector('[data-id="'+p.id+'"] input');i?.focus();i?.select()})
  K.on(body,'click','[data-preset]',el=>{setType(id,el.dataset.preset);paint()})
 }})
}
const dropPart=(id,pid)=>{
 const p=locatePart(pid)?.part;if(!p)return
 edit(id,p.label+' deleted'+(R.entered(p)?', with its '+fmt(num(p.scored))+'/'+fmt(num(p.total)):'')+'.'+examsStay([pid]),c=>{unlinkExams([pid]);c.components=c.components.filter(y=>y!==p)})
}
const setType=(id,type)=>edit(id,'components set',c=>{c.type=type==='theoryNoMte'?'theory':type;c.components=presetParts(type)})

S.actions.register('mark',(record,id)=>{
 const hit=locate(id);if(!hit)return[]
 const{course:c,term}=hit,others=marksState.semesters.filter(t=>t!==term)
 return[{label:'Edit components',run:()=>partsSheet(id)},{label:'Planning details',detail:'Difficulty, attempts and lock',run:()=>detailsForm(id)},
  copyFrom(c).length&&{label:'Copy weights from',run:()=>chooseCopy(id)},
  ...others.slice(-6).map(t=>({label:'Move to '+t.name,run:()=>edit(id,'moved to '+t.name,(x,from)=>{from.subjects=from.subjects.filter(y=>y!==x);t.subjects.push(x)})})),
  {label:'Delete course',detail:contents([c])&&'With its '+contents([c]),danger:true,run:()=>askCourse(id)}]
})
const rowMenu=id=>host.querySelector('[data-more="mark:'+CSS.escape(id)+'"]')||host
const chooseCopy=id=>ui.menu(rowMenu(id),copyFrom(locate(id).course).map(x=>({label:short(x.course),detail:x.course.components.map(p=>p.label+' '+fmt(num(p.weight)||0)).join(', '),run:()=>copyWeights(id,x.course.id)})),'Copy weights from')
const removeCourse=id=>{
 const hit=locate(id);if(!hit)return
 const{course:c,term}=hit
 return edit(id,'deleted from '+term.name+(contents([c])&&', with its '+contents([c]))+'.'+examsStay(paperIds(c)),(x,t)=>{unlinkExams(paperIds(c));t.subjects=t.subjects.filter(y=>y!==x)})
}
async function askCourse(id){
 const hit=locate(id);if(!hit)return
 const{course:c,term}=hit
 if(await ui.confirm({title:'Delete '+titleOf(c)+' from '+term.name+'?',body:(contents([c])?'This deletes its '+contents([c]):'It has no marks yet')+', and it no longer counts in the TGPA of '+term.name+'.'+examsStay(paperIds(c)),action:'Delete course',danger:true}))removeCourse(id)
}
const removeTerm=id=>{
 const t=termOf(id);if(!t)return
 const ids=t.subjects.flatMap(paperIds)
 return change(t.name+' deleted'+(t.subjects.length?', with '+plural(t.subjects.length,'course')+(contents(t.subjects)&&' and '+contents(t.subjects)):'')+'.'+examsStay(ids),s=>{unlinkExams(ids);s.semesters=s.semesters.filter(x=>x!==t)})
}
async function askTerm(id){
 const t=termOf(id);if(!t)return
 const ids=t.subjects.flatMap(paperIds)
 if(!t.subjects.length||await ui.confirm({title:'Delete '+t.name+'?',body:listed(t.subjects.map(short))+(t.subjects.length>1?' go':' goes')+' with it'+(contents(t.subjects)&&', with '+contents(t.subjects))+'.'+examsStay(ids),action:'Delete term',danger:true}))removeTerm(id)
}
const shiftTerm=(id,by)=>{const list=marksState.semesters,i=list.findIndex(t=>same(t.id,id));change(list[i].name+' moved '+(by<0?'earlier':'later'),s=>{const[t]=s.semesters.splice(i,1);s.semesters.splice(i+by,0,t)})}
S.actions.register('term',(record,id)=>{
 const i=marksState.semesters.findIndex(t=>same(t.id,id)),t=marksState.semesters[i]
 return t?[{label:'Move earlier',disabled:!i,run:()=>shiftTerm(id,-1)},{label:'Move later',disabled:i===marksState.semesters.length-1,run:()=>shiftTerm(id,1)},
  {label:'Delete term',detail:t.subjects.length?plural(t.subjects.length,'course')+(t.subjects.length>1?' go':' goes')+' with it':'',danger:true,run:()=>askTerm(id)}]:[]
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
 const r=rules(),out=[],add=(text,k)=>out.push(text+'. '+standingOf(k))
 if(n.method&&n.paper==='ete')add('ETE + MTE combined '+METHOD[r.combinedMethod],'combinedMethod')
 if(n.target!=='D')add(r.boundary==='exact'?'Exact totals against each band':'Totals rounded before each band','boundary')
 if(x.attempt)add('30% rule '+(r.retake30==='apply'?'applies':'does not apply')+' to a retake','retake30')
 if(x.attempt&&R.courseType(x.course)==='theory_practical')add('MTE weight '+(r.practicalRetakeMte==='spread'?'shared by both papers':'moves to the ETE'),'practicalRetakeMte')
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
   (plan&&needs.length?'<table class="f07-all"><caption class="fx-note">All grades</caption>'+R.TARGETS.map(g=>'<tr><th scope="row">'+gradeName(g)+'</th>'+needsOf(x,g).map(n=>'<td class="fx-num">'+esc(needMarks(n))+'</td>').join('')+'</tr>').join('')+'</table>':'')+
   (open.length?'<p class="fx-note f07-open"><b>Rules used here</b><br>'+open.map(esc).join('<br>')+'</p>':'')+
   '<div class="fx-actions">'+(target&&!(x.course.pinnedGoal&&x.course.goal===target)?K.button('Set as aim',{small:true,kind:'primary',attrs:{'data-p':'aim'}}):'')+(open.length?K.button('Change rules',{small:true,kind:'quiet',attrs:{'data-p':'rules'}}):'')+K.button('Close',{small:true,kind:'quiet',attrs:{'data-p':'close'}})+'</div>'
  K.on(el,'click','[data-p]',b=>{close();if(b.dataset.p==='aim')setAim(id,target);if(b.dataset.p==='rules')showRules()})
 },{label:'How this need is worked out'})
}
const showRules=()=>{opened.add('rules');draw();focusSoon('[data-rules] select')}

const dropPlan=id=>{const p=(marksState.scenarios||[]).find(y=>same(y.id,id));if(p)change('"'+p.name+'" deleted. Your grades and aims did not change.',s=>{s.scenarios=s.scenarios.filter(y=>y!==p)})}
async function savePlan(){
 const m=model(),grades={...Object.fromEntries(m.plan.lines.map(x=>[x.id,m.plan.aims[x.id]||'D'])),...Object.fromEntries(m.all.filter(planned).map(x=>[x.id,planned(x)]))}
 if(!Object.keys(grades).length){showToast('No open course to save a plan for','info');return}
 const v=await saveForm({title:'Save this plan',body:'It keeps the aims and planned retakes. It never changes actual grades.',action:'Save plan',fields:[{name:'name',label:'Plan name',value:'Plan '+((marksState.scenarios||[]).length+1),required:true,maxlength:60}]},v=>change('"'+v.name+'" saved',s=>{
  const row={id:S.uid('sp-'),name:v.name,grades,names:Object.fromEntries(Object.keys(grades).map(id=>[id,short(locate(id).course)])),changed:Object.keys(grades).length}
  s.scenarios=[...(s.scenarios||[]),{...row,cgpa:savedValue(m,row).value}]
 }))
 if(!v)return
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
// Compares pasted courses with one term, field by field. Nothing is saved here. `fixes` holds marks the student corrected.
function comparePaste(text,termId,fixes={}){
 const term=termOf(termId),{courses,unread}=R.readPortal(text),same_=(a,b)=>JSON.stringify(a.components)===JSON.stringify(b.components)
 const rows=courses.map((p,i)=>{
  const bad=[],parts=p.components.map((c,j)=>{
   if(!c.problem)return{...c,j}
   const key=i+':'+j,typed=fixes[key],v=typed===undefined?null:R.readScore(typed),max=v?.total??c.total??c.weight
   const why=typed===undefined?c.problem:!v?'Type a mark such as 22/25':v.scored>max?'Above its maximum of '+fmt(max):''
   bad.push({key,label:c.label,value:typed??c.text,why})
   return why?null:{...c,j,problem:'',scored:v.scored,total:v.total??c.total}
  }).filter(Boolean)
  const inTerm=term?.subjects.find(c=>[short(c),code(c.name)].some(n=>tight(n)===tight(p.code))),away=!inTerm&&everyCourse().find(x=>tight(short(x.course))===tight(p.code))
  const course=inTerm||away?.course||null,subject=S.subjects.byCode(p.code),roles=p.components.map(c=>R.roleOf(c.label))
  const twins=courses.map((q,k)=>q.code===p.code?k:-1).filter(k=>k>=0),first=twins.find(k=>same_(courses[k],p))
  const base={code:p.code,name:p.name,course,where:(inTerm?term:away?.term)?.name||'',away:!!away,subject,credits:num(course?course.credits:subject?.credits??null),bad,
   copyOf:first<i?first:null,twins:twins.filter(k=>courses.findIndex(q=>q.code===p.code&&same_(q,courses[k]))===k)}
  const isEndPart=c=>['ete','practical'].includes(R.roleOf(c.label)),ends=p.components.filter(isEndPart),own=role=>course?.components.filter(c=>R.roleIn(c)===role).reduce((n,c)=>n+(num(c.weight)||0),0)||0
  const merged=course&&!roles.includes('mte')&&own('mte')>0&&ends.length&&Math.abs(ends.reduce((n,c)=>n+c.weight,0)-own('mte')-own('ete')-own('practical'))<.01
  const left=[...(course?.components||[])]
  const fields=parts.filter(c=>!merged||!isEndPart(c)).map(c=>{
   const role=R.roleOf(c.label),i=left.findIndex(o=>tight(o.label)===tight(c.label)),k=i>=0?i:left.filter(o=>R.roleIn(o)===role).length===1&&p.components.filter(o=>R.roleOf(o.label)===role).length===1?left.findIndex(o=>R.roleIn(o)===role):-1
   const old=k>=0?left.splice(k,1)[0]:null,total=c.total??(c.scored!==null?c.weight:null),unknown=course?.firstAttempt==='not-stored'&&isEndPart(c),had=old&&!unknown&&R.entered(old),has=c.scored!==null&&!(unknown&&course.attempts.some(a=>num(a.papers[role]?.scored)===c.scored&&num(a.papers[role]?.total)===total))
   const scoreDiff=has&&(!had||num(old.scored)!==c.scored||num(old.total)!==total),weightDiff=!old||num(old.weight)!==c.weight
   return{j:c.j,label:c.label,role,old,had,scored:c.scored,total,assumed:c.total===null&&has,weight:c.weight,scoreDiff,weightDiff,diff:!old||scoreDiff||weightDiff,tick:!(had&&scoreDiff)}
  })
  const marked=parts.filter(isEndPart),whole=marked.length===ends.length
  const attempt=merged&&whole&&marked.some(c=>c.scored!==null)?{papers:Object.fromEntries(marked.map(c=>[R.roleOf(c.label),{scored:c.scored,total:c.total??c.weight}]))}:null
  const known=attempt&&(course.attempts||[]).some(a=>Object.entries(attempt.papers).every(([r,v])=>num(a.papers[r]?.scored)===v.scored&&num(a.papers[r]?.total)===v.total)),st=course&&stageOf(course)
  return{...base,fields,attempt:known?null:attempt,merged,full:!!st?.fail&&!st.left&&st.allowed}
 })
 return{rows,unread}
}
function openPaste(text=''){
 const last=marksState.semesters.at(-1),current=model().term
 const st={text,term:String((current||last)?.id??'new'),rows:[],unread:[],credits:{},fixes:{},copy:{},off:new Set(),on:new Set()}
 // A course that is in the text twice counts only through the copy the student picks.
 const inUse=(r,i)=>r.copyOf===null&&(r.twins.length<2||st.copy[r.code]===String(i))
 const picksOf=(r,i)=>r.fields.filter(f=>f.diff&&ticked(st,i+':'+f.j,f.tick)),tryOf=(r,i)=>r.attempt&&!r.full&&ticked(st,i+':a',true)?r.attempt:null
 let again=()=>{}
 ui.sheet({title:'Paste portal marks',kind:'wide',actions:[{label:'Cancel'},{label:'Apply',primary:true,run:s=>{if(apply())s.close()}}],content(body){
  body.innerHTML='<div data-feature="F07x" class="f07-sheet"><div class="f07-goalrow"><label class="f07-inline"><span>Add new courses to</span><select class="fx-input" data-i="term">'+[...marksState.semesters].reverse().map(t=>'<option value="'+esc(t.id)+'"'+(same(t.id,st.term)?' selected':'')+'>'+esc(t.name)+'</option>').join('')+'<option value="new"'+(st.term==='new'?' selected':'')+'>New term, '+esc(nextTermName())+'</option></select></label></div><textarea class="fx-input" data-i="text" rows="5" autofocus aria-label="Portal marks" placeholder="On the portal open Marks, then Marks Distribution. Copy the whole block and paste it here.">'+esc(text)+'</textarea><div class="f07-preview" aria-live="polite"></div></div>'
  const view=body.querySelector('.f07-preview'),show=(s,t)=>s==null?'blank':fmt(num(s))+'/'+fmt(num(t)??0)
  const line=(key,on,html,off=false)=>'<label class="f07-diff"><input type="checkbox" data-t="'+key+'"'+(on?' checked':'')+(off?' disabled':'')+'><span>'+html+'</span></label>'
  // The weights this course ends up with, from what is ticked now.
  function overHtml(r,i){
   const picks=picksOf(r,i),sum=(r.course?.components||[]).reduce((n,p)=>n+(picks.some(f=>f.old===p)?0:num(p.weight)||0),0)+picks.reduce((n,f)=>n+f.weight,0)
   return picks.length&&sum>100.01?'<p class="fx-warn f07-over">Its weights will add to '+fmt(sum)+' of 100, so it gets no estimate until they are corrected. Untick a line here, or change a weight in the ledger later.</p>':''
  }
  // Says which record changes and how, from what is ticked now.
  function plan(r,i){
   const picks=picksOf(r,i),extra=!!tryOf(r,i),into=st.term==='new'?nextTermName():termOf(st.term)?.name
   if(!r.course)return picks.length?'New course in '+into:'Nothing ticked, so it is not added'
   const fills=picks.filter(f=>f.scoreDiff&&!f.had).length,swaps=picks.filter(f=>f.scoreDiff&&f.had).length,sets=picks.filter(f=>f.old&&f.weightDiff).length,adds=picks.filter(f=>!f.old).length
   const does=[fills&&'fills '+plural(fills,'mark'),swaps&&'replaces '+plural(swaps,'mark'),sets&&'changes '+plural(sets,'weight'),adds&&'adds '+plural(adds,'component'),extra&&'adds an attempt'].filter(Boolean)
   return(!r.away?'Already in '+r.where:does.length?'Already in '+r.where+', so '+r.where+' changes and not '+into:'Already in '+r.where+', not in '+into)+(does.length?': '+listed(does):'. Nothing ticked, so nothing changes')
  }
  const paint=()=>{
   Object.assign(st,comparePaste(st.text,st.term,st.fixes))
   const twice=[...new Set(st.rows.filter(r=>r.copyOf===null&&r.twins.length>1).map(r=>r.code))]
   K.draw(view,!st.text.trim()?'<p class="fx-note">Awaited marks stay blank. You check every change before it is saved.</p>':(!st.rows.length?'<p class="fx-warn" role="alert">No course found in this text</p>':'')+
    twice.map(c=>'<div class="f07-issue f07-copies" role="radiogroup" aria-label="Copy of '+esc(c)+' to use" data-copies="'+esc(c)+'"><p>'+esc(c)+' is in this text '+(st.rows.find(r=>r.code===c).twins.length)+' times with different marks. Choose the one to use.</p><div class="fx-actions">'+[...st.rows.find(r=>r.code===c).twins.map((k,n)=>[String(k),'Copy '+(n+1)]),['none','Neither']].map(([v,l])=>'<label class="f07-check"><input type="radio" name="copy-'+esc(c)+'" data-copy="'+esc(c)+'" value="'+v+'"'+(st.copy[c]===v?' checked':'')+'><span>'+l+'</span></label>').join('')+'</div></div>').join('')+
    st.rows.map((r,i)=>{
    const changes=r.fields.filter(f=>f.diff),used=inUse(r,i),nth=r.twins.indexOf(i)
    if(r.copyOf!==null)return'<section class="f07-found off"><header><b>'+esc(r.name)+'</b><span class="fx-note">The same marks again, so this copy is skipped</span></header></section>'
    return'<section class="f07-found'+(used?'':' off')+'"><header><b>'+esc(r.name)+(r.twins.length>1?', copy '+(nth+1):'')+'</b><span class="fx-note" data-plan="'+i+'">'+esc(used?plan(r,i):st.copy[r.code]?'Not used':'Waits for your choice')+'</span>'+(r.credits===null&&used?'<label class="f07-weight"><input class="fx-input" data-c="'+esc(r.code)+'" inputmode="decimal" aria-label="Credits for '+esc(r.code)+'" value="'+esc(st.credits[r.code]??'')+'"><span>credits</span></label>':'')+'</header>'+(used?overHtml(r,i):'')+
     r.bad.map(b=>'<div class="f07-bad"><label class="f07-weight"><span>'+esc(b.label)+'</span><input class="fx-input" data-fix="'+b.key+'" autocomplete="off" aria-label="'+esc(r.code+' '+b.label)+' mark" value="'+esc(b.value)+'"'+(b.why?' aria-invalid="true" aria-describedby="fix-'+b.key+'"':'')+'></label><small'+(b.why?' class="st-error" id="fix-'+b.key+'"':'')+'>'+esc(b.why?b.why+'. It is left out until you correct it.':'Corrected')+'</small></div>').join('')+
     changes.map(f=>line(i+':'+f.j,used&&ticked(st,i+':'+f.j,f.tick),esc(f.label)+' '+(f.scoreDiff?(f.had?'<del>'+show(f.old.scored,f.old.total)+'</del> → ':'')+'<b>'+show(f.scored,f.total)+'</b>':f.old?'':'awaited')+(f.weightDiff?' <small>weight '+(f.old&&num(f.old.weight)!==null?fmt(num(f.old.weight))+' → ':'')+fmt(f.weight)+'%</small>':'')+(f.tick?'':' <small class="fx-warn">replaces a mark you typed</small>'),!used)).join('')+
     (r.attempt?line(i+':a',used&&!!tryOf(r,i),'New attempt, '+Object.entries(r.attempt.papers).map(([k,v])=>paperName(k)+' <b>'+show(v.scored,v.total)+'</b>').join(', ')+' <small>'+(r.full?'All '+plural(r.full,'reappear attempt')+' are used. Change the limit in planning details to add it.':'The portal merged MTE into the end term. Your first sitting stays.')+'</small>',!used||!!r.full):'')+
     (!changes.length&&!r.attempt&&!r.bad.length?'<p class="fx-note">Nothing new here</p>':'')+'</section>'
   }).join('')+
   (st.unread.length?'<section class="f07-found f07-unread" aria-label="Lines that were not used"><header><b>'+plural(st.unread.length,'line')+' not used</b><span class="fx-note">Complete the text above, or type these marks in the ledger later</span></header><ul>'+st.unread.map(u=>'<li>'+esc((u.code?u.code+' ':'')+'"'+u.text+'"')+' <small>'+esc(u.why)+'</small></li>').join('')+'</ul></section>':'')+
   (st.rows.length?'<p class="fx-note">Unticked changes, and marks missing from the text, stay as they are in your ledger.</p>':''))
  }
  paint();again=paint
  K.on(body,'input','[data-i]',el=>{st[el.dataset.i]=el.value;st.off.clear();st.on.clear();if(el.dataset.i==='text'){st.fixes={};st.copy={}}paint()})
  K.on(body,'change','[data-t]',el=>{const k=el.dataset.t;(el.checked?st.on:st.off).add(k);(el.checked?st.off:st.on).delete(k);paint()})
  K.on(body,'change','[data-copy]',el=>{st.copy[el.dataset.copy]=el.value;paint()})
  K.on(body,'change','[data-fix]',el=>{st.fixes[el.dataset.fix]=el.value;paint()})
  K.on(body,'keydown','[data-fix]',(el,e)=>{if(e.key==='Enter'){e.preventDefault();st.fixes[el.dataset.fix]=el.value;paint()}})
  K.on(body,'input','[data-c]',el=>{st.credits[el.dataset.c]=el.value})
 }})
 function apply(){
  if(!st.rows.length){showToast('No course found in this text','warning');return false}
  const undecided=st.rows.find(r=>r.copyOf===null&&r.twins.length>1&&!st.copy[r.code])
  if(undecided){
   showToast('Choose which copy of '+undecided.code+' to use first','warning')
   const radio=document.querySelector('dialog[open] [data-copy="'+CSS.escape(undecided.code)+'"]');if(radio instanceof HTMLElement)radio.focus()
   return false
  }
  if(Object.values(st.credits).some(v=>creditProblem(v.trim()))){showToast('Use credits from 0 to 40, or leave them blank','warning');return false}
  const touched=new Set(),previous=[],added=[];let fields=0
  const left=st.rows.filter(inUse).reduce((n,r)=>n+r.bad.filter(b=>b.why).length,0)
  moved=[];news=''
  const done=change('Portal marks',s=>{
   let term=termOf(st.term)
   st.rows.forEach((r,i)=>{
    if(!inUse(r,i))return
    const picks=picksOf(r,i),attempt=tryOf(r,i)
    let c=r.course,log=null
    if(!c){
     if(!picks.length)return
     if(!term){term=newTerm(nextTermName());s.semesters.push(term)}
     c=newCourse({name:r.name,credits:r.credits,subjectId:r.subject?.id});term.subjects.push(c);added.push(c.id)
    }else if(picks.length||attempt||num(c.credits)===null&&(st.credits[r.code]||'').trim()!==''){
     // The record keeps the marks as they were, and what this import set, so it can be taken back later.
     log={id:S.uid('ip-'),courseId:c.id,components:structuredClone(c.components),credits:c.credits??null,set:{},made:[]};previous.push(log)
    }
    const typed=(st.credits[r.code]||'').trim()
    if(num(c.credits)===null&&typed!==''){c.credits=+typed;touched.add(c);if(log)log.creditsSet=c.credits}
    // An end-term mark for a first sitting that is not stored stores that sitting again.
    if(c.firstAttempt==='not-stored'&&picks.some(f=>f.scoreDiff&&ROLE_ORDER.includes(f.role))){clearEnds(c);delete c.firstAttempt;c.reappearMode=false;clearEnds(log);log.unknown=true}
    for(const f of picks){
     fields++;touched.add(c)
     let p=f.old
     if(!p){p=newPart(f.label,f.role,f.weight);if(!f.role)delete p.role;c.components.push(p);log?.made.push(p.id)}
     p.weight=f.weight
     if(f.scoreDiff){
      Object.assign(p,{scored:f.scored,total:f.total});delete p.source
      if(f.assumed)p.totalAssumed=true;else delete p.totalAssumed
     }else if(num(p.total)===null&&f.total!==null)p.total=f.total
     if(log&&f.old)log.set[p.id]={scored:p.scored,total:p.total,weight:p.weight}
    }
    if(!r.course){const type=R.typeFromRoles(c);if(type)c.type=type}
    if(attempt){
     fields++;touched.add(c)
     const a={id:S.uid('at-'),kind:stageOf(c).fail?'reappear':'improvement',papers:structuredClone(attempt.papers),source:'import',createdAt:Date.now()}
     c.attempts=[...(c.attempts||[]),a];log.attempt=a.id
    }
   })
   if(!touched.size)return false
   const at=marksState.semesters.map(t=>[t.name,t.subjects.filter(c=>touched.has(c)).map(short)]).filter(x=>x[1].length)
   s.importLog=[...(s.importLog||[]),{id:S.uid('im-'),at:Date.now(),courses:touched.size,fields,previous,added,names:[...touched].map(short)}]
   showToast('Portal marks added to '+at.map(([name,list])=>listed(list)+' in '+name).join(', and ')+(left?'. '+plural(left,'mark')+' left out, because '+(left===1?'it needs':'they need')+' a correction':''),'success')
  })
  // The marks were read again, so the preview compares with those before another try.
  if(done.problem){again();return false}
  if(!done.ok)showToast('Nothing was ticked, so nothing changed','info')
  else opened.add('ledger')
  draw()
  return true
 }
}

// ---------- Restoring an import ----------

const PART_FIELDS=['scored','total','weight']
// What the import changed and what each value goes back to. Values changed again later start unticked.
function restoreLines(row){
 const lines=[],add=line=>lines.push({key:String(lines.length),on:!line.later,...line}),mark=p=>R.entered(p)?fmt(num(p.scored))+'/'+fmt(num(p.total)):'blank'
 for(const was of row.previous||[]){
  const hit=locate(was.courseId);if(!hit)continue
  const c=hit.course,at=short(c)+' in '+hit.term.name
  for(const old of was.components){
   const now=c.components.find(p=>same(p.id,old.id)),set=was.set?.[old.id]
   if(!now||was.set&&!set||PART_FIELDS.every(k=>num(now[k])===num(old[k])))continue
   add({at,text:old.label+' '+mark(now)+' → '+mark(old)+(num(now.weight)===num(old.weight)?'':', weight '+fmt(num(now.weight)||0)+' → '+(num(old.weight)===null?'blank':fmt(num(old.weight)))+'%'),later:!!set&&PART_FIELDS.some(k=>num(now[k])!==num(set[k])),
    run(){for(const k of [...PART_FIELDS,'source','totalAssumed'])if(old[k]===undefined)delete now[k];else now[k]=old[k]
     if(was.unknown&&!c.components.some(p=>ROLE_ORDER.includes(R.roleIn(p))&&R.entered(p)))c.firstAttempt='not-stored'}})
  }
  for(const p of c.components.filter(p=>was.made?.includes(p.id)))add({at,text:p.label+' '+mark(p)+', added by the import, is deleted',run(){unlinkExams([p.id]);c.components=c.components.filter(y=>y!==p)}})
  const a=(c.attempts||[]).find(y=>y.id===was.attempt)
  if(a)add({at,text:tryNames(resultOf(c))[a.id]+', added by the import, is deleted',run(){unlinkExams([a.id]);c.attempts=c.attempts.filter(y=>y!==a)}})
  if(was.creditsSet!==undefined&&num(c.credits)!==null)add({at,text:plural(num(c.credits),'credit')+' → blank',later:num(c.credits)!==was.creditsSet,run(){c.credits=was.credits}})
 }
 for(const id of row.added||[]){
  const hit=locate(id);if(!hit)continue
  const c=hit.course
  add({at:short(c)+' in '+hit.term.name,text:'The course, added by the import, is deleted'+(contents([c])&&', with its '+contents([c])),later:!!c.grade||!!c.attempts?.length,run(){unlinkExams(paperIds(c));hit.term.subjects=hit.term.subjects.filter(y=>y!==c)}})
 }
 return lines
}
function openRestore(id){
 const row=(marksState.importLog||[]).find(e=>same(e.id,id));if(!row)return
 const lines=restoreLines(row),gone=(row.previous||[]).filter(p=>!locate(p.courseId)).length+(row.added||[]).filter(x=>!locate(x)).length,day=importDay(row)
 const groups=[...new Set(lines.map(l=>l.at))]
 const html='<div data-feature="F07x" class="f07-sheet"><p class="fx-note">'+(lines.length?'Ticked marks go back to what they were before this import. Everything else stays.':'Nothing is left to put back. These marks already match what was there before.')+(gone?' '+plural(gone,'course')+' of this import '+(gone===1?'was':'were')+' deleted since, and '+(gone===1?'stays':'stay')+' deleted.':'')+'</p>'+
  groups.map(g=>'<section class="f07-found"><header><b>'+esc(g)+'</b></header>'+lines.filter(l=>l.at===g).map(l=>'<label class="f07-diff"><input type="checkbox" data-r="'+l.key+'"'+(l.on?' checked':'')+'><span>'+esc(l.text)+(l.later?' <small class="fx-warn">changed again after the import</small>':'')+'</span></label>').join('')+'</section>').join('')+'</div>'
 ui.sheet({title:'Restore marks from before '+day,kind:'wide',content:html,actions:lines.length?[{label:'Cancel'},{label:'Restore',primary:true,run(s){
  const picked=lines.filter(l=>s.body.querySelector('[data-r="'+l.key+'"]').checked)
  if(!picked.length){showToast('Nothing was ticked, so nothing changed','info');return}
  moved=[];news=''
  const done=change('Marks from before the '+day+' import are back in '+listed([...new Set(picked.map(l=>l.at))]),state=>{for(const l of picked)l.run();state.importLog.find(e=>same(e.id,id)).restoredAt=Date.now()})
  if(done.problem){lines.splice(0,lines.length,...restoreLines(marksState.importLog.find(e=>same(e.id,id))));return}
  s.close()
  opened.add('rules');focusSoon('[data-rules] > summary')
 }}]:[{label:'Close'}]})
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
  return!change('Attendance table saved',s=>{s.attendanceTable=clean.sort((a,b)=>b.from-a.from)}).problem
 }
}
// A grade point average runs from 0 to 10, and a goal of 0 means nothing.
const inTen=v=>Number(v)>=0&&Number(v)<=10
/** @type {[string,string,(v:string)=>string][]} */
const PAST=[['cgpa','CGPA now',v=>inTen(v)?'':'Use a CGPA from 0 to 10'],['done','Credits done',v=>Number(v)>=0&&Number(v)<=400?'':'Use credits from 0 to 400'],
 ['next','Credits this term',v=>Number(v)>0&&Number(v)<=60?'':'Use credits above 0, up to 60'],['goal','CGPA goal',v=>goalProblem(num(v)??NaN)]]
function openCalculator(){
 let rows=[{credits:'',points:''},{credits:'',points:''}]
 const past={cgpa:'',done:'',next:'',goal:''}
 ui.sheet({title:'Try a goal without courses',actions:[{label:'Close'}],content(body){
  body.innerHTML='<div data-feature="F07x" class="f07-sheet"><p class="fx-note">Nothing here is saved.</p><h3>TGPA from grades</h3><div class="f07-calc"></div><p class="f07-say" role="status" data-out="tgpa"></p><h3>TGPA needed for a CGPA</h3><div class="f07-calcgrid">'+PAST.map(([k,l])=>'<div class="f07-cell"><label class="f07-field"><span>'+l+'</span><input class="fx-input" data-past="'+k+'" inputmode="decimal"></label><small class="st-error" role="alert" id="f07-past-'+k+'"></small></div>').join('')+'</div><p class="f07-say" role="status" data-out="need"></p></div>'
  const list=body.querySelector('.f07-calc'),out=k=>body.querySelector('[data-out='+k+']')
  // An impossible value is explained at its field, and no result uses it.
  const refuse=(input,id,why)=>{
   const note=body.querySelector('#'+id);if(note.textContent!==why)note.textContent=why
   if(why){input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby',id)}else{input.removeAttribute('aria-invalid');input.removeAttribute('aria-describedby')}
   return!!why
  }
  const say=(k,text)=>{const o=out(k);if(o.textContent!==text)o.textContent=text}
  const sums=()=>{
   const rowsBad=rows.map((r,i)=>['credits','points'].map(k=>refuse(list.querySelector('[data-row="'+i+'"] [data-k='+k+']'),'f07-row-'+i+'-'+k,!r[k].trim()?'':k==='credits'?creditProblem(r[k].trim()):inTen(r[k])?'':'Use points from 0 to 10')).some(Boolean)).some(Boolean)
   const good=rows.map(r=>({credits:num(r.credits.trim()),points:num(r.points.trim())})).filter(r=>r.credits>0&&r.points!==null),credits=good.reduce((n,r)=>n+r.credits,0)
   say('tgpa',rowsBad?'Correct the marked field to see the TGPA':credits?'TGPA '+R.showGpa(good.reduce((n,r)=>n+r.credits*r.points,0)/credits,marksState.rules)+' over '+plural(credits,'credit'):'Type credits and grade points')
   const pastBad=PAST.map(([k,,problem])=>refuse(body.querySelector('[data-past='+k+']'),'f07-past-'+k,past[k].trim()?problem(past[k].trim()):'')).some(Boolean)
   const[c,d,n,g]=['cgpa','done','next','goal'].map(k=>num(past[k].trim()))
   const need=c!==null&&d!==null&&n>0&&g!==null?(g*(d+n)-c*d)/n:null
   say('need',pastBad?'Correct the marked field to see the TGPA you need':need===null?'Fill all four':need<=0?'Any passing result reaches it':need>10?'Not reachable this term. Full marks give '+R.showGpa((c*d+10*n)/(d+n),marksState.rules):'You need TGPA '+(Math.ceil(need*100-1e-7)/100).toFixed(2))
  }
  const paint=()=>{list.innerHTML=rows.map((r,i)=>'<div class="f07-trow" data-row="'+i+'"><label class="f07-weight"><span>Credits</span><input class="fx-input" data-k="credits" inputmode="decimal" aria-label="Course '+(i+1)+' credits" value="'+esc(r.credits)+'"></label><label class="f07-weight"><span>Points</span><input class="fx-input" data-k="points" inputmode="decimal" placeholder="0–10" aria-label="Course '+(i+1)+' grade points" value="'+esc(r.points)+'"></label>'+K.button('Remove',{small:true,kind:'quiet',attrs:{'data-k':'drop','aria-label':'Remove course '+(i+1)}})+'<small class="st-error" role="alert" id="f07-row-'+i+'-credits"></small><small class="st-error" role="alert" id="f07-row-'+i+'-points"></small></div>').join('')+K.button('Add course',{small:true,iconName:'plus',attrs:{'data-k':'add'}});sums()}
  paint()
  K.on(body,'input','input[data-k]',el=>{rows[+el.closest('[data-row]').dataset.row][el.dataset.k]=el.value;sums()})
  K.on(body,'input','[data-past]',el=>{past[el.dataset.past]=el.value;sums()})
  K.on(body,'click','button[data-k]',el=>{if(el.dataset.k==='add')rows.push({credits:'',points:''});else rows.splice(+el.closest('[data-row]').dataset.row,1);paint();list.querySelector('.f07-trow:last-of-type input')?.focus()})
 }})
}

// ---------- Buttons ----------

const setKind=(id,kind)=>{const hit=locateAttempt(id),was=tryNames(resultOf(hit.course))[id];edit(hit.course.id,was+(kind?' is now '+(kind==='reappear'?'a reappear':'an improvement'):' follows the marks again'),c=>{const a=hit.attempt;if(kind){a.kind=kind;a.kindSet=true}else delete a.kindSet});focusSoon('[data-do=kind][data-id="'+CSS.escape(id)+'"]')}
const toName=id=>focusSoon('[data-edit="mark:'+CSS.escape(id)+':name"]')
const tipFor=key=>suggestions(model()).find(t=>t.key===key)
const DO={
 paste:()=>openPaste(),newTerm:()=>addTerm(),table:()=>openAttendanceTable(),rules:showRules,bands:()=>{opened.add('rules');draw();focusSoon('[data-cut]')},
 goto:id=>{const x=locate(id);if(!x)return;openTerm(x.term);focusSoon('article[data-ref="mark:'+CSS.escape(id)+'"]')},
 drop:id=>askCourse(id),
 keepTwins:key=>{S.undo.run('Both courses kept',()=>S.links.dismiss(key));draw()},
 unlock:id=>edit(id,'unlocked. Retakes can be suggested again.',c=>{c.locked=false}),
 limit:id=>limitForm(id),
 grade:(id,el,g)=>{setGrade(id,g);focusSoon('[data-grade="'+CSS.escape(id)+'"]')},
 relink:id=>{const hit=locate(id),s=S.subjects.get(hit.course.unlinkedFrom);edit(id,'linked to '+s.code+' again, and shows that code',c=>{const t=longName(c);c.name=s.code+(t?': '+t:'');c.subjectId=s.id;delete c.unlinkedFrom});toName(id)},
 renameSubject:id=>{
  const c=locate(id).course,s=S.subjects.get(c.unlinkedFrom),to=code(c.name)
  S.undo.run(s.code+' is now '+to+' everywhere',()=>{S.subjects.rename(s.id,to);const x=locate(id).course;x.subjectId=s.id;delete x.unlinkedFrom;saveMarksState()});toName(id)
 },
 unlinked:id=>{const s=S.subjects.get(locate(id).course.unlinkedFrom);edit(id,'stays without a link to '+s.code,c=>{delete c.unlinkedFrom});toName(id)},
 restore:id=>openRestore(id),
 page:(id,el)=>ui.menu(el,[{label:'Try a goal without courses',run:openCalculator},{label:'Attendance marks table',run:openAttendanceTable},{label:'Rules and grade bands',run:showRules}]),
 seen:()=>change('Review closed',s=>{s.migration={...s.migration,seen:true};delete s.cutoffsReview},{toast:false}),
 unsee:()=>{change('Review opened',s=>{s.migration={...s.migration,seen:false}},{toast:false});focusSoon('.f07-review button')},
 lpuAll:()=>useBands('LPU bands in use',R.BANDS,'lpu'),
 oldBands:()=>useBands('Old bands restored',{...R.BANDS,...marksState.cutoffsBefore.cutoffs},'custom'),
 lpu:g=>saveBand(g,R.BANDS[g]),
 band:(value,el,g)=>saveBand(g,value),
 tip:(key,el,act)=>{const t=tipFor(key);if(!t)return;if(act==='accept')accept[t.kind](t.id);else if(act==='edit')adjust[t.kind](t.id,el);else S.undo.run(t.text+' suggestion dismissed',()=>S.links.dismiss(key));if(act==='dismiss')draw()},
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
 plan:(id,el,act)=>{if(act==='use')usePlan(id);else dropPlan(id)},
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
    const u=withNews(course.id,short(course)+' '+part.label+' is out of '+fmt(v),()=>edit(course.id,part.label+' is out of '+fmt(v),()=>{const p=locatePart(id).part;p.total=v;delete p.totalAssumed}))
    if(u?.problem)box.querySelector('[role=alert]').textContent=FULL
    else close()
   })
  },{label:'Confirm the maximum'})
 },
 attempt:id=>addAttempt(id),
 kind:(id,el)=>{
  const hit=locateAttempt(id),c=hit.course,a=hit.attempt,st=stageOf(c),now=resultOf(c).attempts.find(t=>t.id===a.id),full=now.kind!=='reappear'&&now.complete&&!st.left
  ui.menu(el,[{label:(now.kind==='reappear'?'✓ ':'')+'Reappear',detail:full?'All '+st.allowed+' are used':'Counts as 1 of '+st.allowed+' attempts',disabled:full,run:()=>setKind(id,'reappear')},{label:(now.kind==='improvement'?'✓ ':'')+'Improvement',detail:'Does not count towards F',run:()=>setKind(id,'improvement')},
   a.kindSet&&R.isBlankTry(a)&&{label:'Follow the marks',detail:'Changes with the result before it, until it has a mark',run:()=>setKind(id,null)}],'Kind of attempt')
 },
 kindTo:(id,el,kind)=>setKind(id,kind),
 dropAttempt:id=>{
  const hit=locateAttempt(id);if(!hit)return
  const ends=hit.course.components.filter(p=>ROLE_ORDER.includes(R.roleIn(p))),unknown=hit.course.firstAttempt==='not-stored'
  const marks=Object.entries(hit.attempt.papers).filter(([,p])=>R.entered(p)).map(([k,p])=>paperName(k)+' '+fmt(num(p.scored))+'/'+fmt(num(p.total)))
  edit(hit.course.id,tryNames(resultOf(hit.course))[id]+(marks.length?' ('+marks.join(', ')+')':'')+' deleted. '+(unknown?'The first sitting is not stored, so '+listed(ends.map(p=>p.label))+(ends.length>1?' stay':' stays')+' blank.':'The first sitting stays.')+examsStay([id]),c=>{
   unlinkExams([id]);c.attempts=c.attempts.filter(a=>a!==hit.attempt)
   // The original app kept the retake's marks in the end papers, so they leave with the retake.
   if(unknown){clearEnds(c);if(!c.attempts.length)c.reappearMode=false}
  })
 },
 samePaper:(id,el,role)=>{const hit=locateAttempt(id),p=firstPaper(hit.course,role);edit(hit.course.id,paperName(role)+' copied',c=>{fixKind(c,id);hit.attempt.papers[role]={scored:p.scored,total:p.total,...(p.totalAssumed&&{totalAssumed:true})}})},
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
 if(!hit&&isRetake(e))return openTry(e)
 S.open({feature:'marks'})
 if(!hit){showToast('Link this exam to a course in Marks first','info');return false}
 if(!linked&&!linkExam(examId,{kind:hit.kind,id:hit.id}).ok)return false
 return hit.kind==='attempt'?showTry(e,hit.id):focusScore('comp:'+hit.id)
}
function showTry(e,id){
 S.open({feature:'marks'})
 const hit=locateAttempt(id)
 return!!hit&&focusScore('att:'+id+':'+paperOf(e,hit.course))
}
// A retake exam without a place yet. One clear attempt is used or added. Otherwise the student chooses.
function openTry(e){
 const list=triesFor(e.id),only=list.length===1?list[0]:null,use=o=>{const u=o.link();return!!u.ok&&showTry(e,u.id)}
 if(!only&&list.length){
  ui.form({title:'Which attempt is '+examName(e.id)+'?',body:'Its marks go to the attempt you choose. The first sitting stays as it is.',action:'Enter marks',fields:[{name:'try',label:'Attempt',type:'select',options:list.map((o,i)=>[i,o.label+' · '+(o.brief??o.detail)]),value:Math.max(0,list.findIndex(o=>o.free))}]}).then(v=>{if(v)use(list[+v.try])})
  return true
 }
 if(only?.free)return use(only)
 S.open({feature:'marks'})
 if(only?.limit)showToast(only.detail+' for '+short(only.course)+', so no other one was added','warning',{label:'Change limit',fn:()=>limitForm(only.course.id)})
 else if(only)showToast(only.label+' has its marks: '+only.detail+'. Link '+examName(e.id)+' to it from the exam menu.','info')
 else{const x=coursesOf(e).at(-1);showToast(x?short(x.course)+' has no '+(partRole(e)==='practical'?'practical ':'')+'end term in Marks yet. Add it under More, Edit components.':e.subject+' is not in Marks yet. Add the course first, then enter this result.','info')}
 return false
}
// The need for the end paper an exam stands for. Any other exam gives null.
function needFor(examId,target='D'){
 const e=S.record('exam',examId),hit=e&&linkOf(e);if(!hit)return null
 const paper=hit.kind==='attempt'?paperOf(e,hit.course):R.roleIn(hit.part);if(!ROLE_ORDER.includes(paper))return null
 const need=R.need(hit.course,hit.kind==='attempt'?hit.attempt:null,paper,target,cuts(),marksState.rules)
 if(['no-paper','entered'].includes(need.status))return null
 const n={paper,...need}
 return{need,text:paperName(paper)+' '+needMarks(n)+' '+(target==='D'?'to pass':'for '+target)+' · '+ruleText(n)+(need.assumes.length?' · assumes '+need.assumes.join(', '):''),courseId:hit.course.id,...(hit.kind==='attempt'?{attemptId:hit.id}:{componentId:hit.id})}
}
S.marks={needFor,openEntry,triesFor,openAttendanceTable,suggestAttendance,link:linkExam,linkFor:id=>{const e=S.record('exam',id),h=e&&linkOf(e);return h?{kind:h.kind,id:h.id,courseId:h.course.id,linkId:h.linkId,...(h.kind==='attempt'&&{role:paperOf(e,h.course),name:tryNames(resultOf(h.course))[h.id]})}:null},
 aimFor:id=>{const e=S.record('exam',id),h=e&&linkOf(e);return h?model().plan.aims[h.course.id]||null:null},
 // With a course or subject id: its grade, stage and the attempt it can take. Without one: the current term.
 standing(id){
  if(id!=null){const hit=locate(id)||everyCourse().findLast(x=>x.course.subjectId===id||subjectOf(x.course)?.id===id);return hit?{...stageOf(hit.course),courseId:hit.course.id}:null}
  const m=model();return{term:m.term?.name||null,tgpa:m.tgpa,cgpa:m.cgpa,range:m.range}},openPaste}
S.facts.register('exam','need',exam=>{const n=needFor(exam.id);return n?[{text:n.text,tone:n.need.status==='needed'||n.need.status==='secured'?'':'warn',open:'mark:'+n.courseId}]:[]})
S.commands.register({id:'marks-paste',title:'Paste portal marks',words:'import ums grades result',run:()=>{S.open({feature:'marks'});openPaste()}})
S.commands.register({id:'marks-goal',title:'Set a TGPA or CGPA goal',words:'marks target gpa aim',run:()=>{S.open({feature:'marks'});focusSoon('[data-goalvalue]')}})
S.commands.register({id:'marks-whatif',title:'Try other grades in the plan',words:['what if','simulator','scenario','saved plans','plan grades'],preview:()=>'Change an aim and see the TGPA or CGPA',run:()=>{
 S.open({feature:'marks'})
 const m=model()
 if(!planHtml(m))openCalculator()
 else focusSoon(!m.plan.on?'[data-do=planOn]':m.plan.lines.length?'.f07-line button[data-do^="aim:"]:not(:disabled)':'.f07-plan summary')
}})
S.commands.register({id:'marks-calculator',title:'Try a goal without courses',words:['gpa calculator','cgpa calculator','what if calculator'],preview:()=>'Nothing in it is saved',run:()=>{S.open({feature:'marks'});openCalculator()}})
S.commands.register({id:'marks-ledger',title:'Enter marks in the ledger',words:['simple mode','advanced mode','enter marks','components','weights'],preview:()=>'One ledger replaces the simple and advanced modes',run:()=>{
 S.open({feature:'marks'})
 const t=model().term
 if(!t)return focusSoon('[data-start] input')
 openTerm(t)
 const at='[data-ref="term:'+CSS.escape(t.id)+'"] '
 focusSoon(host.querySelector(at+'[data-score][value=""]')?at+'[data-score][value=""]':t.subjects.some(c=>c.components.length)?at+'[data-score]':at+'[name=name]')
}})
S.commands.register({id:'marks-attempt',title:'Add a reappear or improvement attempt',words:['retake','improvement','reappear'],preview:()=>'Choose the course first',run:async()=>{
 S.open({feature:'marks'})
 const list=model().all.filter(x=>!x.attempt&&x.st.kind&&x.course.components.some(p=>ROLE_ORDER.includes(R.roleIn(p)))).sort((a,b)=>+b.st.fail-+a.st.fail||(R.POINTS[a.grade]||0)-(R.POINTS[b.grade]||0))
 if(!list.length){showToast('No course has a grade to retake yet','info');return}
 let added
 const v=await saveForm({title:'Add an attempt',action:'Add attempt',fields:[{name:'course',label:'Course',type:'select',options:list.map(x=>[x.id,short(x.course)+' '+fromGrade(x)+', '+(x.st.kind==='reappear'?'reappear, '+x.st.left+' left':'improvement')+', '+x.term.name]),value:list[0].id,hint:'The first sitting stays as it is'}]},v=>added=addAttempt(v.course))
 const x=v&&locate(v.course)
 if(x){openTerm(x.term);if(added?.papers)focusSoon('[data-score^="att:'+CSS.escape(added.id)+':"]')}
}})
S.commands.register({id:'marks-improve',title:'Plan a retake of an old grade',words:['improve','plan retake','improve a grade'],preview:()=>'See what each retake adds to the CGPA',run:()=>{
 S.open({feature:'marks'})
 const m=model()
 if(!m.plan.on&&lowGrades(m).length)return focusSoon('[data-do=planOn]')
 if(!retakes(m).length&&!heldBack(m,[]).length){showToast('No grade is below '+(num(marksState.improveThreshold)??7)+' points, so no retake is suggested','info');return}
 opened.add('retakes');focusSoon('[data-key=retakes] > summary')
}})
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
const isImprovable=c=>{const st=stageOf(c);return!c.locked&&!!st.grade&&st.grade!=='S'&&R.POINTS[st.grade]<(num(marksState.improveThreshold)??7)&&!!st.kind}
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
  const r=counted(c),st=stageOf(c),e=r.attempts.find(a=>a.id===r.from)||r.first,ete=e.checks.find(k=>k.id==='theory-30')||e.checks.find(k=>k.id==='practical-30')
  if(!ete?.entered&&!st.actual)return null
  const alone=ete?.alone??0,both=ete?.combined??null
  return{pass:!st.fail&&(!!st.grade||e.status==='pass'),total:e.total,req1:e.checks[0].ok===true,optionA:alone>=.3-1e-9,optionB:(both??0)>=.3-1e-9,etePct:alone*100,combinedPct:(both??alone)*100,complete:st.actual||e.complete,reappear:R.FAILS.includes(st.grade)}
 },
 marksGradeOptions:selected=>'<option value="">Auto</option>'+GRADES.map(g=>'<option value="'+esc(g)+'"'+(g===selected?' selected':'')+'>'+esc(g)+'</option>').join(''),
 marksChancesLeft:c=>stageOf(c).left,marksAttemptKind:c=>stageOf(c).fail?'reappear':'improvement',marksAttemptWord:(c,caps)=>{const w=stageOf(c).fail?'reappear':'improve';return caps?w[0].toUpperCase()+w.slice(1):w},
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
 setSemesterTarget:(id,v)=>{const t=termOf(id),why=goalProblem(num(v));if(why)showToast(why,'warning');else if(t)change(t.name+' TGPA goal changed',s=>{t.targetSGPA=num(v);s.goalKind='tgpa'})},addSubject:id=>{const t=termOf(id);if(t){openTerm(t);focusSoon('[data-add="'+CSS.escape(t.id)+'"] [name=name]')}},deleteMarksSubject:(t,id)=>removeCourse(id),
 toggleSubjectLocked:(t,id)=>edit(id,'lock changed',c=>{c.locked=!c.locked}),updateChancesUsed:(t,id,v)=>edit(id,'attempts changed',c=>{c.attemptsBefore=Math.max(0,(num(v)||0)-(c.attempts||[]).filter(a=>a.kind==='reappear'&&Object.values(a.papers).every(R.entered)).length);delete c.attemptsReview}),
 updateSubjectCredits:(t,id,v)=>setCourseField(id,'credits',num(v)),setManualGrade:(t,id,g)=>setGrade(id,g),toggleReappear:(t,id)=>addAttempt(id),toggleReappearMode:(t,id)=>addAttempt(id),toggleSubjectExpand:id=>S.open({kind:'mark',id}),
 updateComponent:(t,c,id,field,value)=>partChange(id,field,value),addComponent:(t,id)=>edit(id,'component added',c=>{c.components.push(newPart('New component','ca',0))}),deleteComponent:(t,cid,id)=>dropPart(cid,id),
 applyComponentPreset:(t,id,key)=>{const type={theoryMte:'theory',theoryNoMte:'theoryNoMte',practical:'practical'}[key];if(type)setType(id,type)},changeMarksThreshold:showRules,editCutoffs:()=>DO.bands(),showImportMarksModal:paste,previewImportMarks:paste,applyImportMarks:paste,
 statusBadgeForSubject:c=>badge(counted(c).label),renderComponentEditor:(t,c)=>{const x=model().all.find(y=>y.id===String(c.id));return x?courseHtml(x):''}
})

load();paint()
S.on([KEY,'exams_v1','attendanceState_v1','study_subjects_v1','study_links_v1','study_term_v1'],draw)
S.onRefresh(['exams_v1','attendanceState_v1','study_subjects_v1','study_links_v1'],draw)
ui.prepareLayout(host)
})()
