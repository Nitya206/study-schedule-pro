// LPU marks rules as pure functions. Nothing here reads the page, storage or the clock, and no input is changed.
Study.marksRules=(()=>{
const POINTS={O:10,'A+':9,A:8,'B+':7,B:6,C:5,D:4,E:0,F:0,G:0,I:0}
const LADDER=['E','D','C','B','B+','A','A+','O'],TARGETS=LADDER.slice(1),FAILS=['E','F','G'],NO_PASS=[...FAILS,'I']
const BANDS={O:91,'A+':81,A:71,'B+':61,B:51,C:46,D:40}
// Defaults the app shipped before the LPU bands.
const OLD_BANDS={O:90,'A+':80,A:65,'B+':59,B:50,C:40,D:35}
const CUTOFFS_VERSION=3,PASS=40,SHARE=.3,EPS=1e-9
const DEFAULTS={combinedMethod:'weightage',boundary:'exact',retake30:'apply',attemptsAllowed:5,gpaDisplay:'truncate',practicalRetakeMte:'spread'}
const PRESETS={
 theory:[['Attendance','attendance',5],['CA','ca',25],['Mid Term','mte',20],['End Term','ete',50]],
 theoryNoMte:[['Attendance','attendance',5],['CA','ca',50],['End Term','ete',45]],
 // LPU's split is not known here, so these weights start blank.
 theory_practical:[['Attendance','attendance',null],['CA','ca',null],['Mid Term','mte',null],['End Term','ete',null],['Practical End Term','practical',null]],
 practical:[['Attendance','attendance',5],['CA','ca',45],['Practical End Term','practical',50]]
}
/** @type {(v: any) => number} */
const num=v=>v===null||v===undefined||v===''?NaN:Number(v)
const sum=(list,fn)=>list.reduce((n,x)=>n+fn(x),0)
const fmt=n=>String(Math.round(n*100)/100)
// Cut, not rounded, so a value below a limit never reads as the limit.
const floor2=n=>fmt(Math.floor(n*100+1e-6)/100)
const pc=n=>fmt(Math.floor(n*1000+1e-6)/10)+'%'
const points=g=>POINTS[g]??null
const step=g=>LADDER.indexOf(g)
const rulesOf=rules=>({...DEFAULTS,...rules})

// ---------- Components ----------

const entered=c=>num(c.total)>0&&num(c.scored)>=0&&num(c.scored)<=num(c.total)
const weightOf=c=>{const w=num(c.weight);return w>=0&&w<=100?w:0}
const share=c=>entered(c)?num(c.scored)/num(c.total):0
const gives=c=>share(c)*c.weight
const maxOf=c=>num(c.total)>0?num(c.total):c.weight
const assumedMax=c=>!(num(c.total)>0)||!!c.totalAssumed

// `sure` is false for a label that only falls through to continuous marks.
function guess(label){
 const t=String(label??'').toLowerCase().replace(/[-_\s]+/g,' ').trim()
 const end=/\b(ete|end ?term)\b/.test(t)
 if(/\betp\b/.test(t)||end&&/\bpractical\b/.test(t))return{role:'practical',sure:true}
 if(end)return{role:'ete',sure:true}
 if(/\b(mte|mid ?term)\b/.test(t))return{role:'mte',sure:true}
 if(/\battendance\b/.test(t))return{role:'attendance',sure:true}
 if(/^(practical|lab|viva|final)s?( exam| marks)?$/.test(t))return{role:null,sure:false}
 return{role:'ca',sure:/^(ca|class test|test|quiz|assignment|continuous assessment)\b/.test(t)}
}
const roleOf=label=>guess(label).role
const roleIn=c=>c.role||roleOf(c.label)
const isEnd=c=>c.role==='ete'||c.role==='practical'
const nameOf=c=>c.role==='ete'?'ETE':c.role==='mte'?'MTE':c.role==='practical'?'practical':c.label||'component'

function typeFromRoles(course){
 const roles=(course.components||[]).map(roleIn)
 if(roles.includes(null))return null
 return roles.includes('practical')?roles.includes('ete')?'theory_practical':'practical':roles.includes('ete')?'theory':null
}
const courseType=course=>course.type||typeFromRoles(course)
const TYPE_ROLES={theory:['ete'],practical:['practical'],theory_practical:['ete','practical']}

// The names of grades whose cutoff is missing, out of range or not below the grade above.
function cutoffProblems(cutoffs){
 const bad=new Set(),order=TARGETS.slice(1)
 for(const g of order){const v=num(cutoffs?.[g]);if(!(v>=0&&v<=100))bad.add(g)}
 order.forEach((g,i)=>{const above=order[i+1];if(above&&!bad.has(g)&&!bad.has(above)&&num(cutoffs[g])>=num(cutoffs[above])){bad.add(g);bad.add(above)}})
 return order.filter(g=>bad.has(g)).reverse()
}

function courseIssues(course,cutoffs){
 const list=course.components||[],issues=[]
 if(!list.length)issues.push({code:'no-components'})
 else{
  const unclear=list.filter(c=>!roleIn(c)),roles=list.map(roleIn)
  if(unclear.length)issues.push({code:'role-unclear',ids:unclear.map(c=>c.id)})
  else if(!roles.some(r=>r==='ete'||r==='practical'))issues.push({code:'no-end-paper'})
  else if(course.type){
   const want=TYPE_ROLES[course.type]||[],have=['ete','practical'].filter(r=>roles.includes(r))
   if(want.join()!==have.join())issues.push({code:'type-mismatch',have:typeFromRoles(course)})
  }
  const total=sum(list,weightOf),blank=list.filter(c=>Number.isNaN(num(c.weight))).length
  if(blank||Math.abs(total-100)>.01)issues.push({code:'weights-not-100',total,blank})
 }
 const bad=cutoffProblems(cutoffs)
 if(bad.length)issues.push({code:'cutoffs-invalid',grades:bad})
 return issues
}

// ---------- One sitting ----------

// Components with the weight each one carries in this sitting. A retake replaces MTE and the end papers.
function sitting(course,attempt,rules){
 const parts=(course.components||[]).map(c=>({...c,role:roleIn(c),weight:weightOf(c)}))
 if(!attempt)return course.firstAttempt==='not-stored'?parts.map(p=>isEnd(p)?{...p,scored:null,total:null}:p):parts
 const of=role=>parts.filter(p=>p.role===role),weigh=list=>sum(list,p=>p.weight)
 const ete=weigh(of('ete')),practical=weigh(of('practical')),mte=weigh(of('mte')),ends=ete+practical
 const spread=rulesOf(rules).practicalRetakeMte!=='exclude',keepMte=!ete&&!spread
 const weightFor=(role,w)=>keepMte?w:!ends?w:spread||!practical?w/ends*(ends+mte):role==='ete'?w+mte:w
 return[...parts.filter(p=>!isEnd(p)&&(p.role!=='mte'||keepMte)),
  ...['ete','practical'].filter(r=>of(r).length).map(role=>{
   const paper=attempt.papers?.[role]
   return{id:attempt.id+':'+role,label:of(role)[0].label,role,weight:weightFor(role,weigh(of(role))),scored:paper?.scored??null,total:paper?.total??null,totalAssumed:!!paper?.totalAssumed,retake:true}
  })]
}

// Each check is true, false once it can no longer be met, or null while marks are missing.
function passChecks(course,parts,rules){
 const r=rulesOf(rules),type=courseType(course),used=parts.filter(p=>p.weight>0)
 const total=sum(used,gives),open=used.filter(p=>!entered(p)),best=total+sum(open,p=>p.weight)
 const verdict=(now,most,floor)=>now>=floor-EPS?true:most<floor-EPS?false:null
 /** @type {any[]} */
 const checks=[{id:'total-40',ok:verdict(total,best,PASS),value:total,best,needs:PASS}]
 const of=role=>used.filter(p=>p.role===role)
 const percent=(list,most)=>{const w=sum(list,p=>p.weight);return w?sum(list,p=>entered(p)?gives(p):most?p.weight:0)/w:0}
 const raw=(list,most)=>{const m=sum(list,maxOf);return m?sum(list,p=>entered(p)?num(p.scored):most?maxOf(p):0)/m:0}
 const waived=list=>r.retake30==='waive'&&list.some(p=>p.retake)
 const ete=of('ete'),mte=of('mte'),practical=of('practical')
 if(type!=='practical'&&ete.length&&!waived(ete)){
  const both=most=>mte.length?(r.combinedMethod==='raw'?raw:percent)([...ete,...mte],most):0
  const alone=percent(ete,false),combined=mte.length?both(false):null
  checks.push({id:'theory-30',role:'ete',ok:verdict(Math.max(alone,combined??0),Math.max(percent(ete,true),both(true)),SHARE),alone,combined,method:r.combinedMethod,entered:ete.every(entered)})
 }
 if(type!=='theory'&&practical.length&&!waived(practical))
  checks.push({id:'practical-30',role:'practical',ok:verdict(percent(practical,false),percent(practical,true),SHARE),alone:percent(practical,false),entered:practical.every(entered)})
 const complete=used.length>0&&!open.length
 return{checks,total,best,open,complete,status:checks.some(c=>c.ok===false)?'fail':complete&&checks.every(c=>c.ok)?'pass':'pending'}
}

// Passing totals only. D is what remains above 40, so its stored cutoff is never read.
function gradeBand(total,cutoffs,rules){
 const t=rulesOf(rules).boundary==='round'?Math.floor(total+.5+EPS):total
 return['O','A+','A','B+','B','C'].find(g=>num(cutoffs?.[g])<=t+EPS)||'D'
}

function evaluate(course,attempt,cutoffs,rules){
 const checks=passChecks(course,sitting(course,attempt,rules),rules),issues=courseIssues(course,cutoffs)
 const grade=issues.length||!checks.complete?null:checks.status==='fail'?'E':gradeBand(checks.total,cutoffs,rules)
 return{...checks,grade,issues}
}

// ---------- One course ----------

const limitOf=(course,rules)=>{
 // Older data stored 5 on every course, so only a different or a chosen number is a limit of its own.
 const own=num(course.chancesTotal)
 return own>0&&(course.limitSet||own!==5)?own:rulesOf(rules).attemptsAllowed
}
const isBlankTry=a=>!Object.values(a.papers||{}).some(p=>!Number.isNaN(num(p?.scored)))
function courseResult(course,cutoffs,rules){
 const first=evaluate(course,null,cutoffs,rules),issues=first.issues
 // A blank attempt takes its kind from the results before it. A mark in it, or the student's choice, fixes the kind.
 let passedYet=first.grade?first.status==='pass':first.status==='fail'&&!issues.length?false:null
 const tries=(course.attempts||[]).map(a=>{
  const e=evaluate(course,a,cutoffs,rules),blank=isBlankTry(a),known=!course.grade?passedYet:blank?!NO_PASS.includes(course.grade):null
  const fits=known===null?a.kind:known?'improvement':'reappear'
  if(e.grade)passedYet=!!passedYet||e.status==='pass'
  return{id:a.id,kind:a.kindSet||!blank?a.kind:fits,fits,...e}
 })
 const all=[{id:'first',kind:'first',...first},...tries],marked=all.filter(x=>x.grade)
 const passed=marked.filter(x=>x.status==='pass').sort((a,b)=>POINTS[b.grade]-POINTS[a.grade]||b.total-a.total||all.indexOf(a)-all.indexOf(b))
 const from=passed[0]||marked.at(-1)||null
 const used=(course.attemptsReview?0:Math.max(0,num(course.attemptsBefore)||0))+tries.filter(x=>x.kind==='reappear'&&x.complete).length
 const allowed=limitOf(course,rules)
 let estimate=from?.grade??null
 if(estimate==='E'&&used>=allowed)estimate='F'
 const counted=course.grade||estimate
 return{from:from?.id??null,total:from?from.total:first.total,estimate,counted,label:course.grade?'Actual':estimate?'Est.':'Pending',used,allowed,first,attempts:tries,issues}
}
// The sitting that still waits for marks. Null means the first one.
const openAttempt=course=>(course.attempts||[]).findLast(a=>!sitting(course,a,DEFAULTS).filter(p=>p.weight>0).every(entered))||null

// Where a course stands, for every row, button and other feature. kind is the attempt that can be added next.
const STAGE={E:'reappear',F:'fail',G:'backlog',I:'incomplete'}
function standing(course,cutoffs,rules,result=courseResult(course,cutoffs,rules)){
 const{counted,used,allowed}=result,open=openAttempt(course),now=open?result.attempts.find(a=>a.id===open.id):result.first
 // The marks can already rule out a pass before every paper is in.
 const lost=!counted&&now.status==='fail'&&!now.issues.length,fail=lost||NO_PASS.includes(counted)
 const left=Math.max(0,allowed-used),stage=fail?counted||'E':null
 return{grade:counted,actual:!!course.grade,fail,lost,stage,used,allowed,left,
  kind:fail?left?'reappear':null:counted&&counted!=='S'?'improvement':null,
  text:fail?stage+' ('+STAGE[stage]+') · '+used+' of '+allowed+' used, '+(left||'none')+' left':counted?counted==='S'?'S, outside the TGPA':'Passed with '+counted:'Pending'}
}

// The grades a sitting ends on with nothing more, and with full marks from here.
function bounds(course,attempt,cutoffs,rules){
 if(courseIssues(course,cutoffs).length)return{low:'E',high:'O'}
 const parts=sitting(course,attempt,rules)
 const end=full=>{
  const p=passChecks(course,parts.map(x=>entered(x)?x:{...x,scored:full?maxOf(x):0,total:maxOf(x)||1}),rules)
  return p.status==='pass'?gradeBand(p.total,cutoffs,rules):'E'
 }
 return{low:end(false),high:end(true)}
}

// ---------- Marks needed ----------

function need(course,attempt,paper,target,cutoffs,rules,expected={}){
 const none=(status,more)=>({status,marks:null,max:null,exact:null,byTotal:null,by30:null,binding:null,route:null,target,assumes:[],...more})
 const r=rulesOf(rules),issues=courseIssues(course,cutoffs).filter(i=>i.code!=='cutoffs-invalid'||target!=='D')
 if(issues.length)return none('no-paper',{issues})
 const parts=sitting(course,attempt,r).filter(p=>p.weight>0),mine=parts.filter(p=>p.role===paper),open=mine.filter(p=>!entered(p))
 if(!mine.length)return none('no-paper')
 if(!open.length)return none('entered')
 const other=paper==='ete'?'practical':'ete'
 const block=passChecks(course,parts,r).checks.find(c=>c.role===other&&c.ok===false)
 if(block)return none('blocked',{blockedBy:block})
 const waive=r.retake30==='waive'&&!!attempt,rest=parts.filter(p=>!open.includes(p)),waiting=rest.filter(p=>!entered(p))
 const part=p=>entered(p)?share(p):expected[p.id]!=null?Math.max(0,Math.min(1,expected[p.id]/maxOf(p))):p.role===other&&!waive?SHARE:0
 const weight=sum(open,p=>p.weight),max=sum(open,maxOf),fixed=sum(rest,p=>part(p)*p.weight)
 const cutoff=target==='D'?PASS:num(cutoffs[target])-(r.boundary==='round'?.5:0),floor=Math.max(PASS,cutoff)
 const byTotal=(floor-fixed)*max/weight
 const done=mine.filter(entered),mte=parts.filter(p=>p.role==='mte')
 const alone=(SHARE*sum(mine,p=>p.weight)-sum(done,gives))*max/weight
 const both=paper!=='ete'||!mte.length?Infinity:r.combinedMethod==='raw'
  ?SHARE*(sum(mine,maxOf)+sum(mte,maxOf))-sum(done,p=>num(p.scored))-sum(mte,p=>part(p)*maxOf(p))
  :(SHARE*(sum(mine,p=>p.weight)+sum(mte,p=>p.weight))-sum(done,gives)-sum(mte,p=>part(p)*p.weight))*max/weight
 const by30=waive?0:Math.min(alone,both),route=waive?null:both<alone-EPS?'combined':'alone',exact=Math.max(byTotal,by30,0)
 const assumes=[...waiting.map(p=>part(p)>0?nameOf(p)+' '+fmt(part(p)*maxOf(p))+'/'+fmt(maxOf(p)):nameOf(p)+' is 0'),...open.filter(assumedMax).map(p=>nameOf(p)+' out of '+fmt(maxOf(p)))]
 const out={status:'needed',marks:Math.min(Math.ceil(exact-1e-7),max),max,exact,byTotal,by30,binding:by30>byTotal+EPS?'30':floor>PASS+EPS?'cutoff':'total',route,target,floor,fixed,weight,method:mte.length&&paper==='ete'?r.combinedMethod:null,assumes}
 if(exact<=EPS)return{...out,status:'secured',marks:0}
 if(exact>max+1e-7){
  const full=(floor-sum(rest,p=>(entered(p)?share(p):1)*p.weight))*max/weight
  return{...out,marks:null,status:waiting.length&&full<=max+1e-7?'not-reachable-as-assumed':'not-reachable',waiting:waiting.map(p=>part(p)>0?nameOf(p)+' is '+fmt(part(p)*maxOf(p)):nameOf(p)+' is 0')}
 }
 return out
}

// ---------- TGPA and CGPA ----------

const showGpa=(value,rules)=>value==null?'—':(rulesOf(rules).gpaDisplay==='truncate'?Math.floor(value*100+1e-7)/100:value).toFixed(2)
// Rows are {credits, grade, label}. S sits outside the average, and a course without credits cannot count yet.
function gpa(rows,rules){
 const inside=rows.filter(x=>x.grade!=='S'),known=inside.filter(x=>num(x.credits)>=0),graded=known.filter(x=>x.grade&&points(x.grade)!==null)
 const credits=sum(known,x=>num(x.credits)),gradedCredits=sum(graded,x=>num(x.credits)),total=sum(graded,x=>points(x.grade)*num(x.credits))
 const value=gradedCredits?total/gradedCredits:null,whole=gradedCredits===credits&&known.length===inside.length
 return{value,display:showGpa(value,rules),points:total,graded:gradedCredits,credits,excluded:rows.length-inside.length,unknown:inside.length-known.length,
  label:!graded.length?'Pending':graded.some(x=>x.label!=='Actual')?'Est.':whole?'Actual':'So far',
  text:whole?fmt(credits)+' credits graded':'so far, '+fmt(gradedCredits)+' of '+fmt(credits)+' credits graded'}
}
// Rows are {credits, grade, course}. Graded rows stay as they are.
function gpaRange(rows,cutoffs,rules){
 const known=rows.filter(x=>x.grade!=='S'&&num(x.credits)>0),credits=sum(known,x=>num(x.credits))
 if(!credits)return{low:null,high:null}
 const at=side=>sum(known,x=>points(x.grade||bounds(x.course,openAttempt(x.course),cutoffs,rules)[side])*num(x.credits))/credits
 return{low:at('low'),high:at('high')}
}

// ---------- Planning ----------

// Rows are {id, credits, difficulty, floor, ceil, pin}. Every course passes before any grade is raised.
function planTargets(rows,fixedPoints,requiredPoints){
 const list=rows.map((r,i)=>{
  const top=Math.max(0,step(r.ceil??'O')),low=r.pin?step(r.pin):top<1?0:Math.min(top,Math.max(1,step(r.floor??'E')))
  return{id:r.id,i,credits:num(r.credits)||0,value:(num(r.credits)||0)/(num(r.difficulty)||3),at:low,top:r.pin?low:top}
 })
 const total=()=>fixedPoints+sum(list,x=>POINTS[LADDER[x.at]]*x.credits)
 while(total()<requiredPoints-EPS){
  const next=list.filter(x=>x.at<x.top&&x.credits>0).sort((a,b)=>b.value-a.value||a.at-b.at||b.credits-a.credits||a.i-b.i)[0]
  if(!next)break
  next.at++
 }
 return{grades:Object.fromEntries(list.map(x=>[x.id,LADDER[x.at]])),points:total(),feasible:total()>=requiredPoints-EPS}
}
// Rows are {courseId, credits, grade, eligible, course}. Each option is one retake on its own.
function retakeOptions(rows,target,cutoffs,rules){
 const graded=rows.filter(x=>x.grade&&x.grade!=='S'&&num(x.credits)>0),credits=sum(graded,x=>num(x.credits)),now=sum(graded,x=>points(x.grade)*num(x.credits))
 return graded.filter(x=>x.eligible!==false).flatMap(x=>{
  const cr=num(x.credits),was=points(x.grade)
  const top=x.course?bounds(x.course,{id:'try',kind:'improvement',papers:{}},cutoffs,rules).high:'O'
  const steps=TARGETS.filter(g=>POINTS[g]>was&&step(g)<=step(top))
  if(!steps.length)return[]
  const after=g=>(now+(POINTS[g]-was)*cr)/credits,hit=target==null?null:steps.find(g=>after(g)>=target-EPS),to=hit||steps.at(-1)
  return[{courseId:x.courseId,from:x.grade,to,gain:after(to)-now/credits,reaches:!!hit,steps:steps.map(g=>({grade:g,gain:after(g)-now/credits}))}]
 }).sort((a,b)=>+b.reaches-+a.reaches||b.gain-a.gain)
}

// Published grades with full marks bracket each cutoff. The bracket is shown and never applied by itself.
function calibrate(courses,cutoffs,rules){
 const seen=courses.flatMap(c=>{
  if(step(c.grade)<0)return[]
  const e=[...(c.attempts||[]),null].map(a=>evaluate(c,a,cutoffs,rules)).filter(x=>x.complete&&!x.issues.some(i=>i.code!=='cutoffs-invalid')).sort((a,b)=>b.total-a.total)[0]
  return e?[{grade:c.grade,total:e.total}]:[]
 })
 const brackets=Object.fromEntries(TARGETS.slice(1).map(g=>{
  const at=seen.filter(x=>x.grade===g).map(x=>x.total),below=seen.filter(x=>step(x.grade)<step(g)&&step(x.grade)>0).map(x=>x.total)
  const hi=at.length?Math.min(...at):null,lo=below.length?Math.max(...below):null
  return[g,{lo,hi,samples:at.length,estimate:hi===null?null:Math.max(PASS,Math.round((lo!==null&&lo<hi?(lo+hi)/2:hi)*10)/10)}]
 }))
 return{brackets,observations:seen.length}
}
// Table rows are {from, marks}, where `from` is the lowest percentage that earns the marks.
function suggestAttendance(percent,table,outOf){
 const row=[...(table||[])].filter(x=>num(x.from)>=0&&num(x.marks)>=0).sort((a,b)=>b.from-a.from).find(x=>num(x.from)<=percent+EPS)
 return row&&num(row.marks)<=outOf+EPS?{marks:num(row.marks),row}:null
}

// ---------- Migration ----------

function migrateCutoffs(state){
 if(num(state.cutoffsVersion)>=CUTOFFS_VERSION&&state.cutoffs)return state
 const old=state.cutoffs,has=old&&typeof old==='object'&&Object.keys(old).length
 const before={cutoffsBefore:{cutoffs:has?{...old}:null,version:state.cutoffsVersion??null}}
 const untouched=has&&state.cutoffsSource!=='custom'&&TARGETS.every(g=>num(old[g])===OLD_BANDS[g])
 if(!has||untouched)return{...state,...before,cutoffs:{...BANDS},cutoffsVersion:CUTOFFS_VERSION,cutoffsSource:'lpu'}
 const missing=TARGETS.filter(g=>!Number.isFinite(num(old[g])))
 return{...state,...before,cutoffs:{...old,...Object.fromEntries(missing.map(g=>[g,BANDS[g]]))},cutoffsVersion:CUTOFFS_VERSION,cutoffsSource:'custom',cutoffsReview:true,...(missing.length&&{cutoffsFilled:missing})}
}
function migrateCourse(course){
 if(Array.isArray(course.attempts))return course
 const components=(course.components||[]).map(c=>{const g=guess(c.label);return c.role||!g.sure?c:{...c,role:g.role}})
 const next={...course,components},type=course.type||typeFromRoles(next)
 if(type)next.type=type
 next.attempts=[]
 let counted=0
 if(course.reappearMode){
  const papers={}
  for(const role of ['ete','practical']){
   const list=components.filter(c=>roleIn(c)===role)
   if(list.length)papers[role]=list.every(entered)?{scored:sum(list,c=>num(c.scored)),total:sum(list,c=>num(c.total))}:{scored:null,total:list.length===1?list[0].total??null:null}
  }
  if(Object.keys(papers).length){
   const kind=course.reappear||FAILS.includes(course.grade)?'reappear':'improvement'
   next.attempts=[{id:'at-old-'+course.id,kind,papers,source:'legacy',createdAt:0}]
   next.firstAttempt='not-stored'
   counted=kind==='reappear'&&Object.values(papers).every(entered)?1:0
  }
 }
 next.attemptsBefore=Math.max(0,(num(course.chancesUsed)||0)-counted)
 if(next.attemptsBefore)next.attemptsReview=true
 return next
}
// The estimate the app gave before the pass rules, kept to explain what changed.
function oldEstimate(course,cutoffs){
 const list=course.components||[],end=c=>/end\s*term|\bete\b/i.test(c.label||''),mid=c=>/mid\s*term|\bmte\b/i.test(c.label||''),w=c=>num(c.weight)||0
 const ends=sum(list.filter(end),w),mids=sum(list.filter(mid),w)
 const real=c=>!course.reappearMode||!list.some(end)?w(c):mid(c)?0:end(c)?ends?w(c)/ends*(ends+mids):w(c):w(c)
 const used=list.filter(c=>real(c)>0)
 if(!used.length||Math.abs(sum(used,real)-100)>.01||!used.every(entered))return{grade:null,total:null}
 const total=sum(used,c=>share(c)*real(c))
 return{total,grade:Object.entries(cutoffs||OLD_BANDS).sort((a,b)=>b[1]-a[1]).find(([,cut])=>total>=cut)?.[0]||'E'}
}
const byMethod=c=>c.method==='raw'?'by raw marks':'by weightage'
function checkText(c){
 if(c.id==='total-40')return'Total '+floor2(c.value)+', needs 40'
 if(c.id==='practical-30')return'Practical '+pc(c.alone)+', needs 30%'
 return'ETE '+pc(c.alone)+(c.combined==null?'':', ETE + MTE '+pc(c.combined)+' '+byMethod(c))+', needs 30%'
}
// A check that is met names the route that met it, and what the other route gives.
function passText(c){
 if(c.id==='total-40')return'Total '+floor2(c.value)+', needs 40'
 if(c.id==='practical-30')return'30% rule met by the practical at '+pc(c.alone)
 const alone=c.alone>=SHARE-EPS,both=c.combined>=SHARE-EPS
 if(c.combined==null)return'30% rule met by ETE at '+pc(c.alone)
 if(alone)return'30% rule met by ETE alone at '+pc(c.alone)+'. ETE + MTE '+byMethod(c)+(both?' also meets it at '+pc(c.combined):' is '+pc(c.combined)+', below 30%')
 return'30% rule met by ETE + MTE at '+pc(c.combined)+' '+byMethod(c)+'. ETE alone is '+pc(c.alone)+', below 30%'
}
const issueText=i=>({
 'no-components':'No components yet',
 'role-unclear':'The end-term paper is not named',
 'no-end-paper':'No component is the end-term paper',
 'type-mismatch':'The course type does not match its papers',
 'weights-not-100':i.blank?i.blank+(i.blank===1?' weight is':' weights are')+' blank':'Weights add to '+fmt(i.total||0),
 'cutoffs-invalid':'Cutoffs are out of order at '+(i.grades||[]).join(' and ')
}[i.code])
// Returns the same object when nothing has to change, so a second load writes nothing.
function migrateState(state){
 const banded=migrateCutoffs(state)
 let touched=banded!==state
 const semesters=(banded.semesters||[]).map(t=>{const subjects=(t.subjects||[]).map(migrateCourse);if(!t.subjects||subjects.some((s,i)=>s!==t.subjects[i])){touched=true;return{...t,subjects}}return t})
 if(!touched)return state
 const next={...banded,semesters}
 if(state.migration)return next
 const rows=[]
 semesters.forEach((t,ti)=>t.subjects.forEach((course,ci)=>{
  const was=oldEstimate(state.semesters[ti].subjects[ci],state.cutoffs),now=courseResult(course,next.cutoffs,next.rules)
  if(was.grade===now.estimate)return
  const fail=now.from&&(now.from==='first'?now.first:now.attempts.find(a=>a.id===now.from)).checks.filter(c=>c.ok===false)
  rows.push({id:'mg-'+course.id,courseId:course.id,was:was.grade,now:now.estimate,
   why:now.issues.length?now.issues.map(issueText).join('. '):fail?.length?fail.map(checkText).join('. '):now.estimate?'The '+now.estimate+' band starts at '+(now.estimate==='D'?PASS:next.cutoffs[now.estimate]):'Marks are missing'})
 }))
 const review=semesters.some(t=>t.subjects.some(c=>c.attemptsReview))
 if(rows.length||review||next.cutoffsReview||next.cutoffsBefore?.cutoffs&&semesters.some(t=>t.subjects.length))next.migration={rows,seen:false}
 return next
}

// ---------- Portal text ----------

const COURSE_LINE=/^([A-Za-z]{2,4}\s?\d{3})\s*:\s*(.+)$/
const PORTAL_NOISE=/^(present|absent|awaited|view marks details\.*|marks distribution.*|regular|reappear\/improvement|statistical analysis|marks|grades|\|)$/i
// A mark such as 22 or 22/25. Anything else gives null.
function readScore(text){const m=/^(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?$/.exec(String(text).trim());return m?{scored:+m[1],total:m[2]===undefined?null:+m[2]}:null}
// Courses with their components, and every line that could not be used. A mark that cannot be right keeps its text and a problem.
function readPortal(text){
 const courses=[],unread=[]
 /** @type {any} */
 let cur=null,label=null,marks=null
 const skip=(what,why)=>unread.push({code:cur?.code||'',text:what,why})
 const close=()=>{if(marks)skip(label+', '+marks.text,'the Weighted Marks line is missing');else if(label)skip(label,'no marks under it');label=marks=null}
 for(const raw of String(text||'').split(/\r?\n/)){
  const line=raw.trim().replace(/\s*\|\s*view marks details\.*/i,'').replace(/^[✓✔•\-\s]+/,'').trim()
  if(!line)continue
  const head=COURSE_LINE.exec(line)
  if(head){
   close()
   const code=head[1].replace(/\s/g,'').toUpperCase()
   cur={code,name:code+': '+head[2].trim(),components:[]};courses.push(cur);continue
  }
  const got=/^(marks\s*obtained|weighted\s*marks)\s*:\s*([^/]*?)\s*(?:\/\s*(.*))?$/i.exec(line)
  if(got){
   const weighted=/^w/i.test(got[1]),max=(got[3]??'').trim()
   if(!cur||!label){if(marks)close();skip(line,cur?'no component name above it':'no course above it');continue}
   if(!weighted){if(marks)skip(label+', '+marks.text,'the Weighted Marks line is missing');marks={text:line.replace(/^.*?:\s*/,''),scored:got[2],total:max,cut:got[3]===undefined};continue}
   const weight=num(max)
   if(!marks)skip(label,'the Marks Obtained line is missing')
   else if(!(weight>=0&&weight<=100))skip(label+', '+marks.text,'its weight is missing or not from 0 to 100')
   else{
    const waits=/^(awaited)?$/i.test(marks.scored),scored=/^-?\d+(\.\d+)?$/.test(marks.scored)?+marks.scored:NaN,total=num(marks.total),full=total>0?total:null
    const problem=waits?'':Number.isNaN(scored)?'Not a number':scored<0?'A mark cannot be below 0':marks.cut||marks.total&&!full?'The maximum is missing':scored>(full??weight)?'Above its maximum of '+fmt(full??weight):''
    cur.components.push({label,scored:waits||problem?null:scored,total:full,weight,...(problem&&{problem,text:marks.text})})
   }
   label=marks=null;continue
  }
  if(PORTAL_NOISE.test(line)||/^\d+(\.\d+)?$/.test(line))continue
  if(/^(marks|weighted)\b/i.test(line)){if(cur){skip((label?label+', ':'')+line,'this line is cut off');label=marks=null}continue}
  if(cur){close();label=line}
 }
 close()
 for(const c of courses)if(!c.components.length&&!unread.some(u=>u.code===c.code))unread.push({code:c.code,text:c.name,why:'no marks under it'})
 return{courses:courses.filter(c=>c.components.length),unread}
}

return{POINTS,LADDER,TARGETS,FAILS,NO_PASS,BANDS,OLD_BANDS,DEFAULTS,PRESETS,PASS,num,fmt,step,rulesOf,entered,share,maxOf,nameOf,guess,roleOf,roleIn,courseType,typeFromRoles,cutoffProblems,courseIssues,issueText,checkText,passText,pc,floor2,
 sitting,passChecks,gradeBand,evaluate,limitOf,courseResult,standing,isBlankTry,openAttempt,readScore,readPortal,bounds,need,showGpa,gpa,gpaRange,planTargets,retakeOptions,calibrate,suggestAttendance,
 migrateCutoffs,migrateCourse,migrateState,oldEstimate}
})()
